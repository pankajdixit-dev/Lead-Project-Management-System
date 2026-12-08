const prisma = require('../config/db');
const AppError = require('../utils/AppError');
const { PROJECT_STATUSES, PROJECT_PRIORITIES } = require('../utils/constants');
const { computeTaskSummary } = require('./taskService');
const { cleanupStorageKeys } = require('./attachmentService');
const {
  ASSIGNEE_SELECT,
  USER_AUDIT_SELECT,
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

const PROJECT_INCLUDE = {
  lead: {
    select: {
      id: true,
      leadName: true,
      companyName: true,
      status: true,
    },
  },
  tasks: {
    select: {
      id: true,
      status: true,
      dueDate: true,
    },
  },
  assignedTo: { select: ASSIGNEE_SELECT },
  createdBy: { select: USER_AUDIT_SELECT },
  updatedBy: { select: USER_AUDIT_SELECT },
};

const ALLOWED_SORT_FIELDS = [
  'createdAt',
  'updatedAt',
  'startDate',
  'deadline',
  'projectName',
  'budget',
  'progress',
  'status',
  'priority',
];

const formatProject = (project) => {
  if (!project) return null;
  const { tasks, ...rest } = project;
  return {
    ...rest,
    budget:
      project.budget !== null && project.budget !== undefined ? Number(project.budget) : null,
    ...(tasks !== undefined ? { taskSummary: computeTaskSummary(tasks) } : {}),
  };
};

const parseProgress = (value) => {
  if (value === undefined) return undefined;
  const num = Number(value);
  if (!Number.isInteger(num) || num < 0 || num > 100) {
    throw new AppError('Project progress must be an integer between 0 and 100.', 400);
  }
  return num;
};

const validateProjectPayload = (
  payload,
  isUpdate = false,
  existingProject = null,
  { allowEmptyFields = false } = {}
) => {
  if (!payload || typeof payload !== 'object') {
    throw new AppError('Request payload is required.', 400);
  }

  const data = {};

  if (!isUpdate || payload.projectName !== undefined) {
    data.projectName = normalizeRequiredString(payload.projectName, 200, 'Project name');
  }

  if (!isUpdate || payload.clientName !== undefined) {
    data.clientName = normalizeRequiredString(payload.clientName, 150, 'Client name');
  }

  if (payload.companyName !== undefined) {
    data.companyName = normalizeOptionalString(payload.companyName, 150, 'Company name');
  }

  if (!isUpdate || payload.clientEmail !== undefined) {
    data.clientEmail = validateEmail(payload.clientEmail, 'Client email');
  }

  if (!isUpdate || payload.clientPhone !== undefined) {
    data.clientPhone = validatePhone(payload.clientPhone, 'Client phone');
  }

  if (payload.description !== undefined) {
    data.description = normalizeOptionalString(
      payload.description,
      5000,
      'Project description'
    );
  }

  if (payload.budget !== undefined) {
    data.budget = parseOptionalBudget(payload.budget, 'Project budget');
  }

  if (payload.startDate !== undefined) {
    data.startDate = parseOptionalDate(payload.startDate, 'Start date');
  }

  if (payload.deadline !== undefined) {
    data.deadline = parseOptionalDate(payload.deadline, 'Deadline');
  }

  const effectiveStartDate =
    data.startDate !== undefined ? data.startDate : existingProject?.startDate || null;
  const effectiveDeadline =
    data.deadline !== undefined ? data.deadline : existingProject?.deadline || null;

  if (effectiveStartDate && effectiveDeadline && effectiveDeadline < effectiveStartDate) {
    throw new AppError('Deadline cannot be earlier than the start date.', 400);
  }

  if (!isUpdate || payload.status !== undefined) {
    const status = payload.status === undefined && !isUpdate ? 'Planning' : payload.status;
    if (!PROJECT_STATUSES.includes(status)) {
      throw new AppError(
        `Invalid project status. Allowed values: ${PROJECT_STATUSES.join(', ')}.`,
        400
      );
    }
    data.status = status;
  }

  if (!isUpdate || payload.priority !== undefined) {
    const priority = payload.priority === undefined && !isUpdate ? 'Medium' : payload.priority;
    if (!PROJECT_PRIORITIES.includes(priority)) {
      throw new AppError(
        `Invalid project priority. Allowed values: ${PROJECT_PRIORITIES.join(', ')}.`,
        400
      );
    }
    data.priority = priority;
  }

  if (!isUpdate || payload.progress !== undefined) {
    const progress = payload.progress === undefined && !isUpdate ? 0 : payload.progress;
    data.progress = parseProgress(progress);
  }

  if (isUpdate && !allowEmptyFields && Object.keys(data).length === 0) {
    throw new AppError('At least one field must be provided to update the project.', 400);
  }

  return data;
};

const buildProjectListQuery = (query = {}, user = null) => {
  const {
    search = '',
    status = '',
    priority = '',
    assignedToId = '',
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
      { projectName: { contains: term, mode: 'insensitive' } },
      { clientName: { contains: term, mode: 'insensitive' } },
      { companyName: { contains: term, mode: 'insensitive' } },
      { description: { contains: term, mode: 'insensitive' } },
    ];
  }

  if (typeof status === 'string' && status.trim()) {
    const trimmedStatus = status.trim();
    if (!PROJECT_STATUSES.includes(trimmedStatus)) {
      throw new AppError(`Invalid status filter: ${trimmedStatus}`, 400);
    }
    baseWhere.status = trimmedStatus;
  }

  if (typeof priority === 'string' && priority.trim()) {
    const trimmedPriority = priority.trim();
    if (!PROJECT_PRIORITIES.includes(trimmedPriority)) {
      throw new AppError(`Invalid priority filter: ${trimmedPriority}`, 400);
    }
    baseWhere.priority = trimmedPriority;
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

const listProjects = async (query = {}, user = null) => {
  const { where, orderBy, pageNum, limitNum } = buildProjectListQuery(query, user);

  const [total, rows] = await Promise.all([
    prisma.project.count({ where }),
    prisma.project.findMany({
      where,
      orderBy,
      skip: (pageNum - 1) * limitNum,
      take: limitNum,
      include: PROJECT_INCLUDE,
    }),
  ]);

  return {
    projects: rows.map(formatProject),
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.max(1, Math.ceil(total / limitNum)),
    },
  };
};

const getProjectById = async (rawId, user = null) => {
  const id = parsePositiveInt(rawId, 'project ID');
  const project = await prisma.project.findUnique({
    where: { id },
    include: PROJECT_INCLUDE,
  });

  if (user) {
    assertRecordAccess(project, user, 'Project');
  } else if (!project) {
    throw new AppError('Project not found.', 404);
  }

  return formatProject(project);
};

const createProject = async (payload, user = null) => {
  const data = validateProjectPayload(payload, false);
  const resolvedAssignedToId = user ? await resolveAssigneeOnCreate(payload, user) : null;

  const created = await prisma.project.create({
    data: {
      ...data,
      assignedToId: resolvedAssignedToId,
      createdById: user?.id || null,
      updatedById: user?.id || null,
    },
    include: PROJECT_INCLUDE,
  });

  return formatProject(created);
};

const updateProject = async (rawId, payload, user = null) => {
  const id = parsePositiveInt(rawId, 'project ID');
  const existing = await prisma.project.findUnique({ where: { id } });

  if (user) {
    assertRecordAccess(existing, user, 'Project');
  } else if (!existing) {
    throw new AppError('Project not found.', 404);
  }

  const nextAssignedToId = user ? await resolveAssigneeOnUpdate(payload, existing, user) : undefined;
  const data = validateProjectPayload(payload, true, existing, {
    allowEmptyFields: nextAssignedToId !== undefined,
  });

  const updated = await prisma.project.update({
    where: { id },
    data: {
      ...data,
      ...(nextAssignedToId !== undefined ? { assignedToId: nextAssignedToId } : {}),
      ...(user?.id ? { updatedById: user.id } : {}),
    },
    include: PROJECT_INCLUDE,
  });

  return formatProject(updated);
};

const assignProject = async (rawId, rawAssignedToId, user) => {
  const id = parsePositiveInt(rawId, 'project ID');
  const existing = await prisma.project.findUnique({ where: { id } });

  if (!existing) {
    throw new AppError('Project not found.', 404);
  }

  if (rawAssignedToId === undefined) {
    throw new AppError('assignedToId is required (employee ID or null to unassign).', 400);
  }

  const resolvedAssignedToId = await resolveAssigneeIdForAdmin(rawAssignedToId);
  const updated = await prisma.project.update({
    where: { id },
    data: {
      assignedToId: resolvedAssignedToId,
      updatedById: user?.id || null,
    },
    include: PROJECT_INCLUDE,
  });

  return formatProject(updated);
};

const deleteProject = async (rawId, user = null) => {
  const id = parsePositiveInt(rawId, 'project ID');
  const existing = await prisma.project.findUnique({ where: { id } });

  if (user) {
    assertRecordAccess(existing, user, 'Project');
  } else if (!existing) {
    throw new AppError('Project not found.', 404);
  }

  const attachments = await prisma.attachment.findMany({
    where: { projectId: id },
    select: { storageKey: true },
  });

  await prisma.project.delete({ where: { id } });
  await cleanupStorageKeys(attachments.map((item) => item.storageKey));

  return { id };
};

module.exports = {
  PROJECT_INCLUDE,
  buildProjectListQuery,
  listProjects,
  getProjectById,
  createProject,
  updateProject,
  assignProject,
  deleteProject,
  validateProjectPayload,
  formatProject,
};
