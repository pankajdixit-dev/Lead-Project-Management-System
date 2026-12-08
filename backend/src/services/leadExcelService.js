const prisma = require('../config/db');
const AppError = require('../utils/AppError');
const {
  LEAD_SOURCES,
  LEAD_STATUSES,
  MAX_EXCEL_IMPORT_ROWS,
} = require('../utils/constants');
const {
  normalizeStringCell,
  parseExcelBudget,
  parseExcelDate,
  parseExcelWorksheetRows,
  createExcelWorkbookBuffer,
} = require('../utils/excelHelper');
const { validateUploadedExcelFile } = require('../utils/fileValidation');
const { buildLeadListQuery, validateLeadPayload } = require('./leadService');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+\d][\d\s\-()]{5,28}$/;

const normalizePhoneCompareKey = (phone) =>
  String(phone || '')
    .replace(/[\s\-()]/g, '')
    .toLowerCase();

const LEAD_HEADER_ALIASES = {
  'lead name': 'leadName',
  'client / lead name': 'leadName',
  leadname: 'leadName',
  'company name': 'companyName',
  companyname: 'companyName',
  company: 'companyName',
  email: 'email',
  'email address': 'email',
  mobile: 'mobile',
  phone: 'mobile',
  'phone / mobile': 'mobile',
  'mobile number': 'mobile',
  'phone number': 'mobile',
  'interested service': 'interestedService',
  interestedservice: 'interestedService',
  service: 'interestedService',
  source: 'source',
  'lead source': 'source',
  status: 'status',
  'estimated budget': 'estimatedBudget',
  'estimated budget (inr)': 'estimatedBudget',
  estimatedbudget: 'estimatedBudget',
  'budget (inr)': 'estimatedBudget',
  budget: 'estimatedBudget',
  'follow-up date': 'followUpDate',
  'followup date': 'followUpDate',
  followupdate: 'followUpDate',
  notes: 'description',
  description: 'description',
  'notes / description': 'description',
};

const LEAD_REQUIRED_COLUMNS = [
  { key: 'leadName', label: 'Lead Name' },
  { key: 'email', label: 'Email' },
  { key: 'mobile', label: 'Mobile' },
  { key: 'interestedService', label: 'Interested Service' },
];

const LEAD_EXPORT_COLUMNS = [
  { header: 'Lead Code', key: 'leadCode', width: 14 },
  { header: 'Lead Name', key: 'leadName', width: 24 },
  { header: 'Company Name', key: 'companyName', width: 22 },
  { header: 'Email', key: 'email', width: 28 },
  { header: 'Mobile', key: 'mobile', width: 18 },
  { header: 'Interested Service', key: 'interestedService', width: 24 },
  { header: 'Source', key: 'source', width: 16 },
  { header: 'Status', key: 'status', width: 14 },
  { header: 'Estimated Budget (INR)', key: 'estimatedBudget', width: 22, type: 'currency' },
  { header: 'Follow-up Date', key: 'followUpDate', width: 16, type: 'date' },
  { header: 'Linked Project', key: 'linkedProject', width: 24 },
  { header: 'Notes / Description', key: 'description', width: 34, wrapText: true },
  { header: 'Created At', key: 'createdAt', width: 16, type: 'date' },
];

const LEAD_TEMPLATE_COLUMNS = [
  { header: 'Lead Name *', key: 'leadName', width: 24 },
  { header: 'Company Name', key: 'companyName', width: 22 },
  { header: 'Email *', key: 'email', width: 28 },
  { header: 'Mobile *', key: 'mobile', width: 18 },
  { header: 'Interested Service *', key: 'interestedService', width: 24 },
  { header: 'Source', key: 'source', width: 18 },
  { header: 'Status', key: 'status', width: 16 },
  { header: 'Estimated Budget (INR)', key: 'estimatedBudget', width: 22, type: 'currency' },
  { header: 'Follow-up Date', key: 'followUpDate', width: 18, type: 'date' },
  { header: 'Notes / Description', key: 'description', width: 34, wrapText: true },
];

const validateLeadExcelRow = (rawRow) => {
  const errors = [];

  const leadName = normalizeStringCell(rawRow.leadName);
  const companyNameRaw = normalizeStringCell(rawRow.companyName);
  const emailRaw = normalizeStringCell(rawRow.email).toLowerCase();
  const mobile = normalizeStringCell(rawRow.mobile);
  const interestedService = normalizeStringCell(rawRow.interestedService);
  const sourceRaw = normalizeStringCell(rawRow.source);
  const statusRaw = normalizeStringCell(rawRow.status);
  const descriptionRaw = normalizeStringCell(rawRow.description);

  if (!leadName) {
    errors.push('Lead Name is required.');
  } else if (leadName.length > 150) {
    errors.push('Lead Name must not exceed 150 characters.');
  }

  if (companyNameRaw && companyNameRaw.length > 150) {
    errors.push('Company Name must not exceed 150 characters.');
  }

  if (!emailRaw) {
    errors.push('Email is required.');
  } else if (emailRaw.length > 255 || !EMAIL_REGEX.test(emailRaw)) {
    errors.push('Email format is invalid.');
  }

  if (!mobile) {
    errors.push('Mobile number is required.');
  } else if (mobile.length > 30 || !PHONE_REGEX.test(mobile)) {
    errors.push('Mobile number format is invalid.');
  }

  if (!interestedService) {
    errors.push('Interested Service is required.');
  } else if (interestedService.length > 150) {
    errors.push('Interested Service must not exceed 150 characters.');
  }

  const source = sourceRaw || 'Website';
  if (!LEAD_SOURCES.includes(source)) {
    errors.push(`Invalid Source "${source}". Allowed: ${LEAD_SOURCES.join(', ')}.`);
  }

  const status = statusRaw || 'New';
  if (!LEAD_STATUSES.includes(status)) {
    errors.push(`Invalid Status "${status}". Allowed: ${LEAD_STATUSES.join(', ')}.`);
  }

  const budgetResult = parseExcelBudget(rawRow.estimatedBudget, 'Estimated Budget (INR)');
  if (budgetResult.error) {
    errors.push(budgetResult.error);
  }

  const followUpResult = parseExcelDate(rawRow.followUpDate, 'Follow-up Date');
  if (followUpResult.error) {
    errors.push(followUpResult.error);
  }

  if (descriptionRaw && descriptionRaw.length > 5000) {
    errors.push('Notes / Description must not exceed 5000 characters.');
  }

  const normalized = {
    leadName,
    companyName: companyNameRaw || null,
    email: emailRaw,
    mobile,
    interestedService,
    source,
    status,
    estimatedBudget: budgetResult.value ?? null,
    followUpDate: followUpResult.value ? followUpResult.value.toISOString() : null,
    description: descriptionRaw || null,
  };

  return { errors, normalized };
};

const buildExistingLeadLookup = async (dbClient = prisma) => {
  const existingLeads = await dbClient.lead.findMany({
    select: {
      id: true,
      leadName: true,
      email: true,
      mobile: true,
    },
  });

  const existingByEmail = new Map();
  const existingByMobile = new Map();

  existingLeads.forEach((lead) => {
    if (lead.email) {
      existingByEmail.set(lead.email.trim().toLowerCase(), lead);
    }
    const mobileKey = normalizePhoneCompareKey(lead.mobile);
    if (mobileKey) {
      existingByMobile.set(mobileKey, lead);
    }
  });

  return { existingByEmail, existingByMobile };
};

const exportLeadsToExcel = async (query = {}, user = null) => {
  const { where, orderBy } = buildLeadListQuery(query, user);

  const leads = await prisma.lead.findMany({
    where,
    orderBy,
    include: {
      project: {
        select: {
          id: true,
          projectName: true,
        },
      },
    },
  });

  const rows = leads.map((lead) => ({
    leadCode: `LD-${String(lead.id).padStart(4, '0')}`,
    leadName: lead.leadName,
    companyName: lead.companyName || '',
    email: lead.email,
    mobile: lead.mobile,
    interestedService: lead.interestedService,
    source: lead.source,
    status: lead.status,
    estimatedBudget:
      lead.estimatedBudget !== null && lead.estimatedBudget !== undefined
        ? Number(lead.estimatedBudget)
        : null,
    followUpDate: lead.followUpDate,
    linkedProject: lead.project ? lead.project.projectName : '',
    description: lead.description || '',
    createdAt: lead.createdAt,
  }));

  return createExcelWorkbookBuffer({
    sheetName: 'Leads',
    columns: LEAD_EXPORT_COLUMNS,
    rows,
  });
};

const generateLeadTemplateExcel = async () => {
  const sampleDate = new Date();
  sampleDate.setUTCDate(sampleDate.getUTCDate() + 7);
  const sampleUtcDate = new Date(
    Date.UTC(sampleDate.getUTCFullYear(), sampleDate.getUTCMonth(), sampleDate.getUTCDate())
  );

  return createExcelWorkbookBuffer({
    sheetName: 'Leads Template',
    columns: LEAD_TEMPLATE_COLUMNS,
    rows: [
      {
        leadName: 'Aarav Mehta',
        companyName: 'Mehta Retail Pvt Ltd',
        email: 'aarav.mehta@example.com',
        mobile: '+91 9876543210',
        interestedService: 'E-Commerce Website',
        source: 'Website',
        status: 'New',
        estimatedBudget: 250000,
        followUpDate: sampleUtcDate,
        description: 'Interested in custom storefront with INR payment gateway.',
      },
    ],
    validations: [
      { columnKey: 'source', values: LEAD_SOURCES },
      { columnKey: 'status', values: LEAD_STATUSES },
    ],
    instructionsRows: [
      { field: 'Required Columns (*)', notes: 'Lead Name, Email, Mobile, and Interested Service are mandatory.' },
      { field: 'Source Values', notes: `Allowed (default Website): ${LEAD_SOURCES.join(', ')}` },
      { field: 'Status Values', notes: `Allowed (default New): ${LEAD_STATUSES.join(', ')}` },
      { field: 'Estimated Budget (INR)', notes: 'Non-negative numeric amount in INR (e.g. 250000 or 2,50,000).' },
      { field: 'Follow-up Date', notes: 'Optional date formatted as YYYY-MM-DD (or Excel Date cell).' },
      { field: 'Duplicate & ID Safety', notes: 'Duplicate Email or Mobile records are flagged and never silently overwrite existing Leads. Database IDs are always generated automatically.' },
    ],
  });
};

const previewLeadExcelImport = async (file) => {
  const validatedFile = validateUploadedExcelFile(file);
  const parsedRows = await parseExcelWorksheetRows(
    validatedFile.buffer,
    LEAD_HEADER_ALIASES,
    LEAD_REQUIRED_COLUMNS
  );

  const { existingByEmail, existingByMobile } = await buildExistingLeadLookup();
  const seenEmailsInFile = new Map();
  const seenMobilesInFile = new Map();

  const validRows = [];
  const invalidRows = [];
  let duplicateCount = 0;

  parsedRows.forEach(({ rowNumber, raw }) => {
    const { errors, normalized } = validateLeadExcelRow(raw);
    const mobileKey = normalizePhoneCompareKey(normalized.mobile);
    let isDuplicate = false;

    if (errors.length === 0) {
      if (existingByEmail.has(normalized.email)) {
        const match = existingByEmail.get(normalized.email);
        errors.push(`Duplicate email already exists in database (Lead "${match.leadName}").`);
        isDuplicate = true;
      } else if (seenEmailsInFile.has(normalized.email)) {
        errors.push(`Duplicate email in Excel file (first seen at row ${seenEmailsInFile.get(normalized.email)}).`);
        isDuplicate = true;
      }

      if (mobileKey && existingByMobile.has(mobileKey)) {
        const match = existingByMobile.get(mobileKey);
        errors.push(`Duplicate mobile already exists in database (Lead "${match.leadName}").`);
        isDuplicate = true;
      } else if (mobileKey && seenMobilesInFile.has(mobileKey)) {
        errors.push(`Duplicate mobile in Excel file (first seen at row ${seenMobilesInFile.get(mobileKey)}).`);
        isDuplicate = true;
      }
    }

    if (errors.length > 0) {
      if (isDuplicate) duplicateCount += 1;
      invalidRows.push({
        rowNumber,
        isDuplicate,
        data: normalized,
        errors,
      });
    } else {
      seenEmailsInFile.set(normalized.email, rowNumber);
      if (mobileKey) seenMobilesInFile.set(mobileKey, rowNumber);
      validRows.push({
        rowNumber,
        ...normalized,
      });
    }
  });

  return {
    fileName: validatedFile.originalName,
    summary: {
      totalRows: parsedRows.length,
      validCount: validRows.length,
      invalidCount: invalidRows.length,
      duplicateCount,
    },
    validRows,
    invalidRows,
  };
};

const confirmLeadExcelImport = async (rowsPayload, user = null) => {
  if (!Array.isArray(rowsPayload) || rowsPayload.length === 0) {
    throw new AppError('Please provide at least one valid lead row to import.', 400);
  }
  if (rowsPayload.length > MAX_EXCEL_IMPORT_ROWS) {
    throw new AppError(`Cannot import more than ${MAX_EXCEL_IMPORT_ROWS} rows in a single batch.`, 400);
  }

  return prisma.$transaction(async (tx) => {
    const { existingByEmail, existingByMobile } = await buildExistingLeadLookup(tx);
    const seenEmailsInBatch = new Map();
    const seenMobilesInBatch = new Map();

    const importedLeads = [];
    const skippedDuplicates = [];
    const invalidRows = [];

    for (let idx = 0; idx < rowsPayload.length; idx += 1) {
      const item = rowsPayload[idx] || {};
      const rowNumber = item.rowNumber || idx + 1;
      const { errors, normalized } = validateLeadExcelRow(item);

      if (errors.length > 0) {
        invalidRows.push({ rowNumber, errors });
        continue;
      }

      const mobileKey = normalizePhoneCompareKey(normalized.mobile);
      const duplicateReasons = [];

      if (existingByEmail.has(normalized.email)) {
        const match = existingByEmail.get(normalized.email);
        duplicateReasons.push(`Email already exists in database (Lead "${match.leadName}").`);
      } else if (seenEmailsInBatch.has(normalized.email)) {
        duplicateReasons.push(`Duplicate email in import batch (row ${seenEmailsInBatch.get(normalized.email)}).`);
      }

      if (mobileKey && existingByMobile.has(mobileKey)) {
        const match = existingByMobile.get(mobileKey);
        duplicateReasons.push(`Mobile already exists in database (Lead "${match.leadName}").`);
      } else if (mobileKey && seenMobilesInBatch.has(mobileKey)) {
        duplicateReasons.push(`Duplicate mobile in import batch (row ${seenMobilesInBatch.get(mobileKey)}).`);
      }

      if (duplicateReasons.length > 0) {
        skippedDuplicates.push({ rowNumber, leadName: normalized.leadName, reasons: duplicateReasons });
        continue;
      }

      // Enforce domain payload validation and explicitly omit any database IDs
      const validatedData = validateLeadPayload(normalized, false);
      const created = await tx.lead.create({
        data: {
          ...validatedData,
          assignedToId: null,
          createdById: user?.id || null,
          updatedById: user?.id || null,
        },
      });

      seenEmailsInBatch.set(normalized.email, rowNumber);
      if (mobileKey) seenMobilesInBatch.set(mobileKey, rowNumber);
      importedLeads.push({
        id: created.id,
        leadName: created.leadName,
        email: created.email,
      });
    }

    if (invalidRows.length > 0) {
      throw new AppError('Import aborted because one or more submitted rows failed validation.', 400, invalidRows);
    }

    return {
      importedCount: importedLeads.length,
      skippedCount: skippedDuplicates.length,
      importedLeads,
      skippedDuplicates,
    };
  });
};

module.exports = {
  exportLeadsToExcel,
  generateLeadTemplateExcel,
  previewLeadExcelImport,
  confirmLeadExcelImport,
};
