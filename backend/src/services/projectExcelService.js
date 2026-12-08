const prisma = require('../config/db');
const AppError = require('../utils/AppError');
const {
  PROJECT_PRIORITIES,
  PROJECT_STATUSES,
  MAX_EXCEL_IMPORT_ROWS,
} = require('../utils/constants');
const {
  normalizeStringCell,
  parseExcelBudget,
  parseExcelDate,
  parseExcelProgress,
  parseExcelWorksheetRows,
  createExcelWorkbookBuffer,
} = require('../utils/excelHelper');
const { validateUploadedExcelFile } = require('../utils/fileValidation');
const { computeTaskSummary } = require('./taskService');
const { buildProjectListQuery, validateProjectPayload } = require('./projectService');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+\d][\d\s\-()]{5,28}$/;

const buildProjectDuplicateKey = (projectName, clientEmail) =>
  `${String(projectName || '').trim().toLowerCase()}::${String(clientEmail || '').trim().toLowerCase()}`;

const PROJECT_HEADER_ALIASES = {
  'project name': 'projectName',
  projectname: 'projectName',
  'client name': 'clientName',
  clientname: 'clientName',
  'company name': 'companyName',
  companyname: 'companyName',
  company: 'companyName',
  'client email': 'clientEmail',
  clientemail: 'clientEmail',
  email: 'clientEmail',
  'client phone': 'clientPhone',
  clientphone: 'clientPhone',
  phone: 'clientPhone',
  mobile: 'clientPhone',
  status: 'status',
  priority: 'priority',
  'budget (inr)': 'budget',
  budget: 'budget',
  'progress (%)': 'progress',
  progress: 'progress',
  'start date': 'startDate',
  startdate: 'startDate',
  deadline: 'deadline',
  description: 'description',
  notes: 'description',
};

const PROJECT_REQUIRED_COLUMNS = [
  { key: 'projectName', label: 'Project Name' },
  { key: 'clientName', label: 'Client Name' },
  { key: 'clientEmail', label: 'Client Email' },
  { key: 'clientPhone', label: 'Client Phone' },
];

const PROJECT_EXPORT_COLUMNS = [
  { header: 'Project Code', key: 'projectCode', width: 15 },
  { header: 'Project Name', key: 'projectName', width: 26 },
  { header: 'Client Name', key: 'clientName', width: 22 },
  { header: 'Company Name', key: 'companyName', width: 22 },
  { header: 'Client Email', key: 'clientEmail', width: 28 },
  { header: 'Client Phone', key: 'clientPhone', width: 18 },
  { header: 'Status', key: 'status', width: 15 },
  { header: 'Priority', key: 'priority', width: 14 },
  { header: 'Budget (INR)', key: 'budget', width: 20, type: 'currency' },
  { header: 'Progress (%)', key: 'progress', width: 15, type: 'percent' },
  { header: 'Task Completion (%)', key: 'taskCompletion', width: 20, type: 'percent' },
  { header: 'Start Date', key: 'startDate', width: 15, type: 'date' },
  { header: 'Deadline', key: 'deadline', width: 15, type: 'date' },
  { header: 'Linked Lead', key: 'linkedLead', width: 22 },
  { header: 'Description', key: 'description', width: 34, wrapText: true },
  { header: 'Created At', key: 'createdAt', width: 15, type: 'date' },
];

const PROJECT_TEMPLATE_COLUMNS = [
  { header: 'Project Name *', key: 'projectName', width: 26 },
  { header: 'Client Name *', key: 'clientName', width: 22 },
  { header: 'Company Name', key: 'companyName', width: 22 },
  { header: 'Client Email *', key: 'clientEmail', width: 28 },
  { header: 'Client Phone *', key: 'clientPhone', width: 18 },
  { header: 'Status', key: 'status', width: 16 },
  { header: 'Priority', key: 'priority', width: 15 },
  { header: 'Budget (INR)', key: 'budget', width: 20, type: 'currency' },
  { header: 'Progress (%)', key: 'progress', width: 15, type: 'number' },
  { header: 'Start Date', key: 'startDate', width: 16, type: 'date' },
  { header: 'Deadline', key: 'deadline', width: 16, type: 'date' },
  { header: 'Description', key: 'description', width: 34, wrapText: true },
];

const validateProjectExcelRow = (rawRow) => {
  const errors = [];

  const projectName = normalizeStringCell(rawRow.projectName);
  const clientName = normalizeStringCell(rawRow.clientName);
  const companyNameRaw = normalizeStringCell(rawRow.companyName);
  const clientEmail = normalizeStringCell(rawRow.clientEmail).toLowerCase();
  const clientPhone = normalizeStringCell(rawRow.clientPhone);
  const statusRaw = normalizeStringCell(rawRow.status);
  const priorityRaw = normalizeStringCell(rawRow.priority);
  const descriptionRaw = normalizeStringCell(rawRow.description);

  if (!projectName) {
    errors.push('Project Name is required.');
  } else if (projectName.length > 200) {
    errors.push('Project Name must not exceed 200 characters.');
  }

  if (!clientName) {
    errors.push('Client Name is required.');
  } else if (clientName.length > 150) {
    errors.push('Client Name must not exceed 150 characters.');
  }

  if (companyNameRaw && companyNameRaw.length > 150) {
    errors.push('Company Name must not exceed 150 characters.');
  }

  if (!clientEmail) {
    errors.push('Client Email is required.');
  } else if (clientEmail.length > 255 || !EMAIL_REGEX.test(clientEmail)) {
    errors.push('Client Email format is invalid.');
  }

  if (!clientPhone) {
    errors.push('Client Phone is required.');
  } else if (clientPhone.length > 30 || !PHONE_REGEX.test(clientPhone)) {
    errors.push('Client Phone format is invalid.');
  }

  const status = statusRaw || 'Planning';
  if (!PROJECT_STATUSES.includes(status)) {
    errors.push(`Invalid Status "${status}". Allowed: ${PROJECT_STATUSES.join(', ')}.`);
  }

  const priority = priorityRaw || 'Medium';
  if (!PROJECT_PRIORITIES.includes(priority)) {
    errors.push(`Invalid Priority "${priority}". Allowed: ${PROJECT_PRIORITIES.join(', ')}.`);
  }

  const budgetResult = parseExcelBudget(rawRow.budget, 'Budget (INR)');
  if (budgetResult.error) {
    errors.push(budgetResult.error);
  }

  const progressResult = parseExcelProgress(rawRow.progress);
  if (progressResult.error) {
    errors.push(progressResult.error);
  }

  const startDateResult = parseExcelDate(rawRow.startDate, 'Start Date');
  if (startDateResult.error) {
    errors.push(startDateResult.error);
  }

  const deadlineResult = parseExcelDate(rawRow.deadline, 'Deadline');
  if (deadlineResult.error) {
    errors.push(deadlineResult.error);
  }

  if (
    startDateResult.value &&
    deadlineResult.value &&
    deadlineResult.value < startDateResult.value
  ) {
    errors.push('Deadline cannot be earlier than Start Date.');
  }

  if (descriptionRaw && descriptionRaw.length > 5000) {
    errors.push('Description must not exceed 5000 characters.');
  }

  const normalized = {
    projectName,
    clientName,
    companyName: companyNameRaw || null,
    clientEmail,
    clientPhone,
    status,
    priority,
    budget: budgetResult.value ?? null,
    progress: progressResult.value ?? 0,
    startDate: startDateResult.value ? startDateResult.value.toISOString() : null,
    deadline: deadlineResult.value ? deadlineResult.value.toISOString() : null,
    description: descriptionRaw || null,
  };

  return { errors, normalized };
};

const buildExistingProjectLookup = async (dbClient = prisma) => {
  const existingProjects = await dbClient.project.findMany({
    select: {
      id: true,
      projectName: true,
      clientEmail: true,
    },
  });

  const existingByKey = new Map();
  existingProjects.forEach((project) => {
    const key = buildProjectDuplicateKey(project.projectName, project.clientEmail);
    existingByKey.set(key, project);
  });

  return existingByKey;
};

const exportProjectsToExcel = async (query = {}, user = null) => {
  const { where, orderBy } = buildProjectListQuery(query, user);

  const projects = await prisma.project.findMany({
    where,
    orderBy,
    include: {
      lead: {
        select: {
          id: true,
          leadName: true,
        },
      },
      tasks: {
        select: {
          id: true,
          status: true,
          dueDate: true,
        },
      },
    },
  });

  const rows = projects.map((project) => {
    const taskSummary = computeTaskSummary(project.tasks || []);
    return {
      projectCode: `PRJ-${String(project.id).padStart(4, '0')}`,
      projectName: project.projectName,
      clientName: project.clientName,
      companyName: project.companyName || '',
      clientEmail: project.clientEmail,
      clientPhone: project.clientPhone,
      status: project.status,
      priority: project.priority,
      budget:
        project.budget !== null && project.budget !== undefined ? Number(project.budget) : null,
      progress: project.progress ?? 0,
      taskCompletion: taskSummary.completionPercentage ?? 0,
      startDate: project.startDate,
      deadline: project.deadline,
      linkedLead: project.lead ? project.lead.leadName : '',
      description: project.description || '',
      createdAt: project.createdAt,
    };
  });

  return createExcelWorkbookBuffer({
    sheetName: 'Projects',
    columns: PROJECT_EXPORT_COLUMNS,
    rows,
  });
};

const generateProjectTemplateExcel = async () => {
  const startUtc = new Date();
  const startDate = new Date(
    Date.UTC(startUtc.getUTCFullYear(), startUtc.getUTCMonth(), startUtc.getUTCDate())
  );
  const deadline = new Date(startDate);
  deadline.setUTCDate(deadline.getUTCDate() + 30);

  return createExcelWorkbookBuffer({
    sheetName: 'Projects Template',
    columns: PROJECT_TEMPLATE_COLUMNS,
    rows: [
      {
        projectName: 'Customer Portal Revamp',
        clientName: 'Priya Sharma',
        companyName: 'Sharma Logistics',
        clientEmail: 'priya.sharma@example.com',
        clientPhone: '+91 9820098200',
        status: 'Planning',
        priority: 'High',
        budget: 450000,
        progress: 10,
        startDate,
        deadline,
        description: 'Phase 1 customer dashboard and invoice portal.',
      },
    ],
    validations: [
      { columnKey: 'status', values: PROJECT_STATUSES },
      { columnKey: 'priority', values: PROJECT_PRIORITIES },
    ],
    instructionsRows: [
      { field: 'Required Columns (*)', notes: 'Project Name, Client Name, Client Email, and Client Phone are mandatory.' },
      { field: 'Status Values', notes: `Allowed (default Planning): ${PROJECT_STATUSES.join(', ')}` },
      { field: 'Priority Values', notes: `Allowed (default Medium): ${PROJECT_PRIORITIES.join(', ')}` },
      { field: 'Budget (INR)', notes: 'Non-negative numeric amount in INR (e.g. 450000 or 4,50,000).' },
      { field: 'Progress (%)', notes: 'Whole integer between 0 and 100 (default 0).' },
      { field: 'Start Date & Deadline', notes: 'Use YYYY-MM-DD (or Excel Date cells). Deadline cannot be earlier than Start Date.' },
      { field: 'Duplicate & Relation Safety', notes: 'Duplicate (Project Name + Client Email) combinations are flagged and never silently overwrite existing Projects or modify Lead-to-Project links.' },
    ],
  });
};

const previewProjectExcelImport = async (file) => {
  const validatedFile = validateUploadedExcelFile(file);
  const parsedRows = await parseExcelWorksheetRows(
    validatedFile.buffer,
    PROJECT_HEADER_ALIASES,
    PROJECT_REQUIRED_COLUMNS
  );

  const existingByKey = await buildExistingProjectLookup();
  const seenInFile = new Map();

  const validRows = [];
  const invalidRows = [];
  let duplicateCount = 0;

  parsedRows.forEach(({ rowNumber, raw }) => {
    const { errors, normalized } = validateProjectExcelRow(raw);
    const dupKey = buildProjectDuplicateKey(normalized.projectName, normalized.clientEmail);
    let isDuplicate = false;

    if (errors.length === 0) {
      if (existingByKey.has(dupKey)) {
        const match = existingByKey.get(dupKey);
        errors.push(
          `Duplicate project already exists in database ("${match.projectName}" for ${match.clientEmail}).`
        );
        isDuplicate = true;
      } else if (seenInFile.has(dupKey)) {
        errors.push(`Duplicate project + client email in Excel file (first seen at row ${seenInFile.get(dupKey)}).`);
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
      seenInFile.set(dupKey, rowNumber);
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

const confirmProjectExcelImport = async (rowsPayload, user = null) => {
  if (!Array.isArray(rowsPayload) || rowsPayload.length === 0) {
    throw new AppError('Please provide at least one valid project row to import.', 400);
  }
  if (rowsPayload.length > MAX_EXCEL_IMPORT_ROWS) {
    throw new AppError(`Cannot import more than ${MAX_EXCEL_IMPORT_ROWS} rows in a single batch.`, 400);
  }

  return prisma.$transaction(async (tx) => {
    const existingByKey = await buildExistingProjectLookup(tx);
    const seenInBatch = new Map();

    const importedProjects = [];
    const skippedDuplicates = [];
    const invalidRows = [];

    for (let idx = 0; idx < rowsPayload.length; idx += 1) {
      const item = rowsPayload[idx] || {};
      const rowNumber = item.rowNumber || idx + 1;
      const { errors, normalized } = validateProjectExcelRow(item);

      if (errors.length > 0) {
        invalidRows.push({ rowNumber, errors });
        continue;
      }

      const dupKey = buildProjectDuplicateKey(normalized.projectName, normalized.clientEmail);
      const duplicateReasons = [];

      if (existingByKey.has(dupKey)) {
        const match = existingByKey.get(dupKey);
        duplicateReasons.push(
          `Project "${match.projectName}" for ${match.clientEmail} already exists in database.`
        );
      } else if (seenInBatch.has(dupKey)) {
        duplicateReasons.push(
          `Duplicate project in import batch (first seen at row ${seenInBatch.get(dupKey)}).`
        );
      }

      if (duplicateReasons.length > 0) {
        skippedDuplicates.push({
          rowNumber,
          projectName: normalized.projectName,
          reasons: duplicateReasons,
        });
        continue;
      }

      // Enforce domain validation and keep leadId untouched (null)
      const validatedData = validateProjectPayload(normalized, false);
      const created = await tx.project.create({
        data: {
          ...validatedData,
          leadId: null,
          assignedToId: null,
          createdById: user?.id || null,
          updatedById: user?.id || null,
        },
      });

      seenInBatch.set(dupKey, rowNumber);
      importedProjects.push({
        id: created.id,
        projectName: created.projectName,
        clientEmail: created.clientEmail,
      });
    }

    if (invalidRows.length > 0) {
      throw new AppError('Import aborted because one or more submitted rows failed validation.', 400, invalidRows);
    }

    return {
      importedCount: importedProjects.length,
      skippedCount: skippedDuplicates.length,
      importedProjects,
      skippedDuplicates,
    };
  });
};

module.exports = {
  exportProjectsToExcel,
  generateProjectTemplateExcel,
  previewProjectExcelImport,
  confirmProjectExcelImport,
};
