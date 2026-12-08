const prisma = require('../config/db');
const AppError = require('../utils/AppError');
const { LEAD_SOURCES, LEAD_STATUSES } = require('../utils/constants');
const { validateProjectPayload, formatProject, PROJECT_INCLUDE } = require('./projectService');
const { cleanupStorageKeys } = require('./attachmentService');
const {
  ASSIGNEE_SELECT,
  USER_AUDIT_SELECT,
  isAdminUser,
  getAccessScopeWhere,
  combineWhereWithScope,
  assertRecordAccess,
  resolveAssigneeIdForAdmin,
  resolveAssigneeOnCreate,
  resolveAssigneeOnUpdate,
} = require('../utils/accessControl');
const {
  parsePositiveInt,
  normalizeOptionalString,
  normalizeRequiredString,
  validateEmail,
  validatePhone,
  parseOptionalBudget,
  parseOptionalDate,
} = require('../utils/validators');

const LEAD_INCLUDE = {
  project: {
    select: {
      id: true,
      projectName: true,
      status: true,
    },
  },
  assignedTo: { select: ASSIGNEE_SELECT },
  createdBy: { select: USER_AUDIT_SELECT },
  updatedBy: { select: USER_AUDIT_SELECT },
};

const ALLOWED_SORT_FIELDS = [
  'createdAt',
  'updatedAt',
  'followUpDate',
  'leadName',
  'estimatedBudget',
  'status',
];

const formatLead = (lead) => {
  if (!lead) return null;
  return {
    ...lead,
    estimatedBudget:
      lead.estimatedBudget !== null && lead.estimatedBudget !== undefined
        ? Number(lead.estimatedBudget)
        : null,
  };
};

const validateLeadPayload = (payload, isUpdate = false, { allowEmptyFields = false } = {}) => {
  if (!payload || typeof payload !== 'object') {
    throw new AppError('Request payload is required.', 400);
  }

  const data = {};

  if (!isUpdate || payload.leadName !== undefined) {
    data.leadName = normalizeRequiredString(payload.leadName, 150, 'Client / Lead name');
  }

  if (payload.companyName !== undefined) {
    data.companyName = normalizeOptionalString(payload.companyName, 150, 'Company name');
  }

  if (!isUpdate || payload.email !== undefined) {
    data.email = validateEmail(payload.email, 'Email address');
  }

  if (!isUpdate || payload.mobile !== undefined) {
    data.mobile = validatePhone(payload.mobile, 'Phone / Mobile number');
  }

  if (!isUpdate || payload.interestedService !== undefined) {
    data.interestedService = normalizeRequiredString(
      payload.interestedService,
      150,
      'Interested service'
    );
  }

  if (!isUpdate || payload.source !== undefined) {
    const source = payload.source === undefined && !isUpdate ? 'Website' : payload.source;
    if (!LEAD_SOURCES.includes(source)) {
      throw new AppError(`Invalid lead source. Allowed values: ${LEAD_SOURCES.join(', ')}.`, 400);
    }
    data.source = source;
  }

  if (!isUpdate || payload.status !== undefined) {
    const status = payload.status === undefined && !isUpdate ? 'New' : payload.status;
    if (!LEAD_STATUSES.includes(status)) {
      throw new AppError(`Invalid lead status. Allowed values: ${LEAD_STATUSES.join(', ')}.`, 400);
    }
    data.status = status;
  }

  if (payload.estimatedBudget !== undefined) {
    data.estimatedBudget = parseOptionalBudget(payload.estimatedBudget, 'Estimated budget');
  }

  if (payload.followUpDate !== undefined) {
    data.followUpDate = parseOptionalDate(payload.followUpDate, 'Follow-up date');
  }

  if (payload.description !== undefined) {
    data.description = normalizeOptionalString(payload.description, 5000, 'Notes / Description');
  }

  if (isUpdate && !allowEmptyFields && Object.keys(data).length === 0) {
    throw new AppError('At least one field must be provided to update the lead.', 400);
  }

  return data;
};

const buildLeadListQuery = (query = {}, user = null) => {
  const {
    search = '',
    status = '',
    source = '',
    assignedToId = '',
    followUpFrom = '',
    followUpTo = '',
    sortBy = 'createdAt',
    sortOrder = 'desc',
    page = 1,
    limit = 10,
  } = query;

  const pageNum = Math.max(1, Number.parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 10));

  const baseWhere = {};

  if (typeof search === 'string' && search.trim()) {
    const term = search.trim();
    baseWhere.OR = [
      { leadName: { contains: term, mode: 'insensitive' } },
      { companyName: { contains: term, mode: 'insensitive' } },
      { email: { contains: term, mode: 'insensitive' } },
      { mobile: { contains: term, mode: 'insensitive' } },
      { interestedService: { contains: term, mode: 'insensitive' } },
    ];
  }

  if (typeof status === 'string' && status.trim()) {
    const trimmedStatus = status.trim();
    if (!LEAD_STATUSES.includes(trimmedStatus)) {
      throw new AppError(`Invalid status filter: ${trimmedStatus}`, 400);
    }
    baseWhere.status = trimmedStatus;
  }

  if (typeof source === 'string' && source.trim()) {
    const trimmedSource = source.trim();
    if (!LEAD_SOURCES.includes(trimmedSource)) {
      throw new AppError(`Invalid source filter: ${trimmedSource}`, 400);
    }
    baseWhere.source = trimmedSource;
  }

  if (followUpFrom || followUpTo) {
    baseWhere.followUpDate = {};
    if (followUpFrom) {
      baseWhere.followUpDate.gte = parseOptionalDate(followUpFrom, 'followUpFrom');
    }
    if (followUpTo) {
      const endDate = parseOptionalDate(followUpTo, 'followUpTo');
      endDate.setHours(23, 59, 59, 999);
      baseWhere.followUpDate.lte = endDate;
    }
  }

  const scopeWhere = user ? getAccessScopeWhere(user, assignedToId) : {};
  const where = combineWhereWithScope(baseWhere, scopeWhere);

  const resolvedSortBy = ALLOWED_SORT_FIELDS.includes(sortBy) ? sortBy : 'createdAt';
  const resolvedSortOrder = sortOrder === 'asc' ? 'asc' : 'desc';

  return {
    where,
    orderBy: { [resolvedSortBy]: resolvedSortOrder },
    pageNum,
    limitNum,
  };
};

const listLeads = async (query = {}, user = null) => {
  const { where, orderBy, pageNum, limitNum } = buildLeadListQuery(query, user);

  const [total, rows] = await Promise.all([
    prisma.lead.count({ where }),
    prisma.lead.findMany({
      where,
      orderBy,
      skip: (pageNum - 1) * limitNum,
      take: limitNum,
      include: LEAD_INCLUDE,
    }),
  ]);

  return {
    leads: rows.map(formatLead),
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.max(1, Math.ceil(total / limitNum)),
    },
  };
};

const getLeadById = async (rawId, user = null) => {
  const id = parsePositiveInt(rawId, 'lead ID');
  const lead = await prisma.lead.findUnique({
    where: { id },
    include: LEAD_INCLUDE,
  });

  if (user) {
    assertRecordAccess(lead, user, 'Lead');
  } else if (!lead) {
    throw new AppError('Lead not found.', 404);
  }

  return formatLead(lead);
};

const createLead = async (payload, user = null) => {
  const data = validateLeadPayload(payload, false);
  const resolvedAssignedToId = user ? await resolveAssigneeOnCreate(payload, user) : null;

  const created = await prisma.lead.create({
    data: {
      ...data,
      assignedToId: resolvedAssignedToId,
      createdById: user?.id || null,
      updatedById: user?.id || null,
    },
    include: LEAD_INCLUDE,
  });

  return formatLead(created);
};

const updateLead = async (rawId, payload, user = null) => {
  const id = parsePositiveInt(rawId, 'lead ID');
  const existing = await prisma.lead.findUnique({ where: { id } });

  if (user) {
    assertRecordAccess(existing, user, 'Lead');
  } else if (!existing) {
    throw new AppError('Lead not found.', 404);
  }

  const nextAssignedToId = user ? await resolveAssigneeOnUpdate(payload, existing, user) : undefined;
  const data = validateLeadPayload(payload, true, {
    allowEmptyFields: nextAssignedToId !== undefined,
  });

  const updated = await prisma.lead.update({
    where: { id },
    data: {
      ...data,
      ...(nextAssignedToId !== undefined ? { assignedToId: nextAssignedToId } : {}),
      ...(user?.id ? { updatedById: user.id } : {}),
    },
    include: LEAD_INCLUDE,
  });

  return formatLead(updated);
};

const assignLead = async (rawId, rawAssignedToId, user) => {
  const id = parsePositiveInt(rawId, 'lead ID');
  const existing = await prisma.lead.findUnique({ where: { id } });

  if (!existing) {
    throw new AppError('Lead not found.', 404);
  }

  if (rawAssignedToId === undefined) {
    throw new AppError('assignedToId is required (employee ID or null to unassign).', 400);
  }

  const resolvedAssignedToId = await resolveAssigneeIdForAdmin(rawAssignedToId);
  const updated = await prisma.lead.update({
    where: { id },
    data: {
      assignedToId: resolvedAssignedToId,
      updatedById: user?.id || null,
    },
    include: LEAD_INCLUDE,
  });

  return formatLead(updated);
};

const deleteLead = async (rawId, user = null) => {
  const id = parsePositiveInt(rawId, 'lead ID');
  const existing = await prisma.lead.findUnique({ where: { id } });

  if (user) {
    assertRecordAccess(existing, user, 'Lead');
  } else if (!existing) {
    throw new AppError('Lead not found.', 404);
  }

  const attachments = await prisma.attachment.findMany({
    where: { leadId: id },
    select: { storageKey: true },
  });

  await prisma.lead.delete({ where: { id } });
  await cleanupStorageKeys(attachments.map((item) => item.storageKey));

  return { id };
};

const convertLeadToProject = async (rawLeadId, payload = {}, user = null) => {
  const leadId = parsePositiveInt(rawLeadId, 'lead ID');

  return prisma.$transaction(async (tx) => {
    const lead = await tx.lead.findUnique({
      where: { id: leadId },
      include: {
        project: {
          select: {
            id: true,
            projectName: true,
            status: true,
          },
        },
      },
    });

    if (user) {
      assertRecordAccess(lead, user, 'Lead');
    } else if (!lead) {
      throw new AppError('Lead not found.', 404);
    }

    if (lead.project) {
      throw new AppError('This lead has already been converted into a project.', 409);
    }

    if (lead.status === 'Lost') {
      throw new AppError(
        'Lost leads cannot be converted to a project. Please update the lead status first.',
        400
      );
    }

    let projectAssignedToId = lead.assignedToId ?? null;
    if (user) {
      if (isAdminUser(user)) {
        if (payload?.assignedToId !== undefined) {
          projectAssignedToId = await resolveAssigneeIdForAdmin(payload.assignedToId, tx);
        }
      } else if (
        payload?.assignedToId !== undefined &&
        payload?.assignedToId !== null &&
        payload?.assignedToId !== '' &&
        Number(payload.assignedToId) !== user.id
      ) {
        throw new AppError('Only administrators can assign projects to other users.', 403);
      } else {
        projectAssignedToId = lead.assignedToId ?? user.id;
      }
    }

    const projectPayload = {
      projectName: payload.projectName,
      clientName: payload.clientName !== undefined ? payload.clientName : lead.leadName,
      companyName: payload.companyName !== undefined ? payload.companyName : lead.companyName,
      clientEmail: payload.clientEmail !== undefined ? payload.clientEmail : lead.email,
      clientPhone: payload.clientPhone !== undefined ? payload.clientPhone : lead.mobile,
      description:
        payload.description !== undefined ? payload.description : lead.description,
      budget:
        payload.budget !== undefined
          ? payload.budget
          : lead.estimatedBudget !== null && lead.estimatedBudget !== undefined
            ? Number(lead.estimatedBudget)
            : null,
      startDate: payload.startDate,
      deadline: payload.deadline,
      status: payload.status || 'Planning',
      priority: payload.priority || 'Medium',
      progress: payload.progress !== undefined ? payload.progress : 0,
    };

    const validatedProjectData = validateProjectPayload(projectPayload, false);

    // Update Lead status first so any failure in Project creation triggers a full DB rollback.
    const updatedLead =
      lead.status === 'Converted'
        ? await tx.lead.findUnique({ where: { id: leadId }, include: LEAD_INCLUDE })
        : await tx.lead.update({
            where: { id: leadId },
            data: {
              status: 'Converted',
              ...(user?.id ? { updatedById: user.id } : {}),
            },
            include: LEAD_INCLUDE,
          });

    const createdProject = await tx.project.create({
      data: {
        ...validatedProjectData,
        leadId,
        assignedToId: projectAssignedToId,
        createdById: user?.id || null,
        updatedById: user?.id || null,
      },
      include: PROJECT_INCLUDE,
    });

    const hydratedLead = {
      ...updatedLead,
      project: {
        id: createdProject.id,
        projectName: createdProject.projectName,
        status: createdProject.status,
      },
    };

    return {
      project: formatProject(createdProject),
      lead: formatLead(hydratedLead),
    };
  });
};

module.exports = {
  buildLeadListQuery,
  validateLeadPayload,
  formatLead,
  listLeads,
  getLeadById,
  createLead,
  updateLead,
  assignLead,
  deleteLead,
  convertLeadToProject,
};
