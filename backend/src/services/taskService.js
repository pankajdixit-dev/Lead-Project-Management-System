const prisma = require('../config/db');
const AppError = require('../utils/AppError');
const { TASK_PRIORITIES, TASK_STATUSES } = require('../utils/constants');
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
  getUtcStartOfToday,
  normalizeOptionalString,
  normalizeRequiredString,
  parseOptionalDate,
  parsePositiveInt,
} = require('../utils/validators');

const ALLOWED_SORT_FIELDS = [
  'createdAt',
  'updatedAt',
  'startDate',
  'dueDate',
  'title',
  'status',
  'priority',
];

const PROJECT_SUMMARY_SELECT = {
  id: true,
  projectName: true,
  clientName: true,
  budget: true,
  status: true,
  assignedToId: true,
};

const TASK_INCLUDE = {
  project: { select: PROJECT_SUMMARY_SELECT },
  assignedTo: { select: ASSIGNEE_SELECT },
  createdBy: { select: USER_AUDIT_SELECT },
  updatedBy: { select: USER_AUDIT_SELECT },
};

const formatTask = (task) => {
  if (!task) return null;
  const todayUtc = getUtcStartOfToday();
  const isOverdue = Boolean(
    task.dueDate && task.status !== 'Completed' && new Date(task.dueDate) < todayUtc
  );

  const formattedProject = task.project
    ? {
        ...task.project,
        budget:
          task.project.budget !== null && task.project.budget !== undefined
            ? Number(task.project.budget)
            : null,
      }
    : undefined;

  return {
    ...task,
    isOverdue,
    ...(formattedProject ? { project: formattedProject } : {}),
  };
};

const computeTaskSummary = (tasks = []) => {
  const todayUtc = getUtcStartOfToday();
  const totalTasks = tasks.length;
  let completedTasks = 0;
  let overdueTasks = 0;
  let upcomingTasks = 0;

  for (const task of tasks) {
    if (task.status === 'Completed') {
      completedTasks += 1;
    } else if (task.dueDate) {
      const due = new Date(task.dueDate);
      if (due < todayUtc) {
        overdueTasks += 1;
      } else {
        upcomingTasks += 1;
      }
    }
  }

  const pendingTasks = totalTasks - completedTasks;
  const completionPercent =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  return {
    totalTasks,
    completedTasks,
    pendingTasks,
    overdueTasks,
    upcomingTasks,
    completionPercent,
  };
};

const ensureProjectAccess = async (projectId, user = null) => {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, projectName: true, assignedToId: true },
  });
  if (user) {
    assertRecordAccess(project, user, 'Project');
  } else if (!project) {
    throw new AppError('Project not found.', 404);
  }
  return project;
};

const validateTaskPayload = (
  payload,
  isUpdate = false,
  existingTask = null,
  { allowEmptyFields = false } = {}
) => {
  if (!payload || typeof payload !== 'object') {
    throw new AppError('Request payload is required.', 400);
  }

  const data = {};

  if (!isUpdate || payload.title !== undefined) {
    data.title = normalizeRequiredString(payload.title, 200, 'Task title');
  }

  if (payload.description !== undefined) {
    data.description = normalizeOptionalString(payload.description, 5000, 'Task description');
  }

  if (!isUpdate || payload.status !== undefined) {
    const status = payload.status === undefined && !isUpdate ? 'To Do' : payload.status;
    if (!TASK_STATUSES.includes(status)) {
      throw new AppError(
        `Invalid task status. Allowed values: ${TASK_STATUSES.join(', ')}.`,
        400
      );
    }
    data.status = status;
  }

  if (!isUpdate || payload.priority !== undefined) {
    const priority = payload.priority === undefined && !isUpdate ? 'Medium' : payload.priority;
    if (!TASK_PRIORITIES.includes(priority)) {
      throw new AppError(
        `Invalid task priority. Allowed values: ${TASK_PRIORITIES.join(', ')}.`,
        400
      );
    }
    data.priority = priority;
  }

  if (payload.startDate !== undefined) {
    data.startDate = parseOptionalDate(payload.startDate, 'Start date');
  }

  if (payload.dueDate !== undefined) {
    data.dueDate = parseOptionalDate(payload.dueDate, 'Due date');
  }

  const effectiveStartDate =
    data.startDate !== undefined ? data.startDate : existingTask?.startDate || null;
  const effectiveDueDate =
    data.dueDate !== undefined ? data.dueDate : existingTask?.dueDate || null;

  if (effectiveStartDate && effectiveDueDate && effectiveDueDate < effectiveStartDate) {
    throw new AppError('Due date cannot be earlier than the start date.', 400);
  }

  if (isUpdate && !allowEmptyFields && Object.keys(data).length === 0) {
    throw new AppError('At least one field must be provided to update the task.', 400);
  }

  return data;
};

const buildTaskWhere = ({ search = '', status = '', priority = '', schedule = '', projectId = '' }) => {
  const where = {};

  if (projectId !== undefined && projectId !== null && String(projectId).trim() !== '') {
    where.projectId = parsePositiveInt(projectId, 'project ID');
  }

  if (typeof search === 'string' && search.trim()) {
    const term = search.trim();
    where.OR = [
      { title: { contains: term, mode: 'insensitive' } },
      { description: { contains: term, mode: 'insensitive' } },
      { project: { projectName: { contains: term, mode: 'insensitive' } } },
      { project: { clientName: { contains: term, mode: 'insensitive' } } },
    ];
  }

  if (typeof status === 'string' && status.trim()) {
    const trimmedStatus = status.trim();
    if (!TASK_STATUSES.includes(trimmedStatus)) {
      throw new AppError(`Invalid status filter: ${trimmedStatus}`, 400);
    }
    where.status = trimmedStatus;
  }

  if (typeof priority === 'string' && priority.trim()) {
    const trimmedPriority = priority.trim();
    if (!TASK_PRIORITIES.includes(trimmedPriority)) {
      throw new AppError(`Invalid priority filter: ${trimmedPriority}`, 400);
    }
    where.priority = trimmedPriority;
  }

  if (typeof schedule === 'string' && schedule.trim()) {
    const trimmedSchedule = schedule.trim().toLowerCase();
    const todayUtc = getUtcStartOfToday();

    if (trimmedSchedule === 'overdue') {
      where.dueDate = { lt: todayUtc };
      if (!where.status) {
        where.status = { not: 'Completed' };
      } else if (where.status === 'Completed') {
        // Completed tasks are never overdue
        where.id = -1;
      }
    } else if (trimmedSchedule === 'upcoming') {
      where.dueDate = { gte: todayUtc };
      if (!where.status) {
        where.status = { not: 'Completed' };
      } else if (where.status === 'Completed') {
        where.id = -1;
      }
    } else if (trimmedSchedule !== 'all') {
      throw new AppError('Invalid schedule filter. Allowed values: all, overdue, upcoming.', 400);
    }
  }

  return where;
};

const listProjectTasks = async (rawProjectId, query = {}, user = null) => {
  const projectId = parsePositiveInt(rawProjectId, 'project ID');
  await ensureProjectAccess(projectId, user);

  const { sortBy = 'createdAt', sortOrder = 'desc' } = query;
  const where = buildTaskWhere({ ...query, projectId });
  const resolvedSortBy = ALLOWED_SORT_FIELDS.includes(sortBy) ? sortBy : 'createdAt';
  const resolvedSortOrder = sortOrder === 'asc' ? 'asc' : 'desc';

  const [filteredRows, allProjectTasks] = await Promise.all([
    prisma.task.findMany({
      where,
      orderBy: [{ [resolvedSortBy]: resolvedSortOrder }, { id: 'desc' }],
      include: TASK_INCLUDE,
    }),
    prisma.task.findMany({
      where: { projectId },
      select: { id: true, status: true, dueDate: true },
    }),
  ]);

  return {
    tasks: filteredRows.map(formatTask),
    taskSummary: computeTaskSummary(allProjectTasks),
  };
};

const listTasks = async (query = {}, user = null) => {
  const { sortBy = 'createdAt', sortOrder = 'desc', page = 1, limit = 10, assignedToId = '' } = query;
  const pageNum = Math.max(1, Number.parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 10));

  const projectScope = user ? getAccessScopeWhere(user, assignedToId) : {};
  const taskScopeWhere =
    Object.keys(projectScope).length > 0 ? { project: projectScope } : {};

  const baseWhere = buildTaskWhere(query);
  const where = combineWhereWithScope(baseWhere, taskScopeWhere);

  const resolvedSortBy = ALLOWED_SORT_FIELDS.includes(sortBy) ? sortBy : 'createdAt';
  const resolvedSortOrder = sortOrder === 'asc' ? 'asc' : 'desc';
  const todayUtc = getUtcStartOfToday();

  const [total, rows, allTotal, allCompleted, allOverdue, allUpcoming] = await Promise.all([
    prisma.task.count({ where }),
    prisma.task.findMany({
      where,
      orderBy: [{ [resolvedSortBy]: resolvedSortOrder }, { id: 'desc' }],
      skip: (pageNum - 1) * limitNum,
      take: limitNum,
      include: TASK_INCLUDE,
    }),
    prisma.task.count({ where: taskScopeWhere }),
    prisma.task.count({ where: combineWhereWithScope({ status: 'Completed' }, taskScopeWhere) }),
    prisma.task.count({
      where: combineWhereWithScope(
        { status: { not: 'Completed' }, dueDate: { lt: todayUtc } },
        taskScopeWhere
      ),
    }),
    prisma.task.count({
      where: combineWhereWithScope(
        { status: { not: 'Completed' }, dueDate: { gte: todayUtc } },
        taskScopeWhere
      ),
    }),
  ]);

  return {
    tasks: rows.map(formatTask),
    summary: {
      totalTasks: allTotal,
      completedTasks: allCompleted,
      pendingTasks: allTotal - allCompleted,
      overdueTasks: allOverdue,
      upcomingTasks: allUpcoming,
    },
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.max(1, Math.ceil(total / limitNum)),
    },
  };
};

const getTaskById = async (rawTaskId, rawProjectId = null, user = null) => {
  const taskId = parsePositiveInt(rawTaskId, 'task ID');
  const projectId = rawProjectId !== null ? parsePositiveInt(rawProjectId, 'project ID') : null;

  if (projectId !== null) {
    await ensureProjectAccess(projectId, user);
  }

  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: TASK_INCLUDE,
  });

  if (!task || (projectId !== null && task.projectId !== projectId)) {
    throw new AppError('Task not found.', 404);
  }

  if (user) {
    assertRecordAccess(task.project, user, 'Task');
  }

  return formatTask(task);
};

const createTask = async (payload, rawProjectId = null, user = null) => {
  const resolvedProjectId =
    rawProjectId !== null
      ? parsePositiveInt(rawProjectId, 'project ID')
      : parsePositiveInt(payload?.projectId, 'project ID');

  const parentProject = await ensureProjectAccess(resolvedProjectId, user);
  const data = validateTaskPayload(payload, false);

  let resolvedAssignedToId = parentProject.assignedToId || null;
  if (user) {
    if (isAdminUser(user)) {
      resolvedAssignedToId =
        payload?.assignedToId !== undefined
          ? await resolveAssigneeIdForAdmin(payload.assignedToId)
          : parentProject.assignedToId || null;
    } else {
      resolvedAssignedToId = await resolveAssigneeOnCreate(payload, user);
    }
  }

  const created = await prisma.task.create({
    data: {
      ...data,
      projectId: resolvedProjectId,
      assignedToId: resolvedAssignedToId,
      createdById: user?.id || null,
      updatedById: user?.id || null,
    },
    include: TASK_INCLUDE,
  });

  return formatTask(created);
};

const updateTask = async (rawTaskId, payload, rawProjectId = null, user = null) => {
  const taskId = parsePositiveInt(rawTaskId, 'task ID');
  const scopedProjectId =
    rawProjectId !== null ? parsePositiveInt(rawProjectId, 'project ID') : null;

  if (scopedProjectId !== null) {
    await ensureProjectAccess(scopedProjectId, user);
  }

  const existing = await prisma.task.findUnique({
    where: { id: taskId },
    include: {
      project: { select: { id: true, assignedToId: true } },
    },
  });
  if (!existing || (scopedProjectId !== null && existing.projectId !== scopedProjectId)) {
    throw new AppError('Task not found.', 404);
  }

  if (user) {
    assertRecordAccess(existing.project, user, 'Task');
  }

  let nextProjectId = existing.projectId;
  if (scopedProjectId === null && payload?.projectId !== undefined) {
    nextProjectId = parsePositiveInt(payload.projectId, 'project ID');
    await ensureProjectAccess(nextProjectId, user);
  }

  const nextAssignedToId = user ? await resolveAssigneeOnUpdate(payload, existing, user) : undefined;
  const hasProjectMove = nextProjectId !== existing.projectId;

  const data = validateTaskPayload(payload, true, existing, {
    allowEmptyFields: nextAssignedToId !== undefined || hasProjectMove,
  });

  const updated = await prisma.task.update({
    where: { id: taskId },
    data: {
      ...data,
      projectId: nextProjectId,
      ...(nextAssignedToId !== undefined ? { assignedToId: nextAssignedToId } : {}),
      ...(user?.id ? { updatedById: user.id } : {}),
    },
    include: TASK_INCLUDE,
  });

  return formatTask(updated);
};

const deleteTask = async (rawTaskId, rawProjectId = null, user = null) => {
  const taskId = parsePositiveInt(rawTaskId, 'task ID');
  const scopedProjectId =
    rawProjectId !== null ? parsePositiveInt(rawProjectId, 'project ID') : null;

  if (scopedProjectId !== null) {
    await ensureProjectAccess(scopedProjectId, user);
  }

  const existing = await prisma.task.findUnique({
    where: { id: taskId },
    include: {
      project: { select: { id: true, assignedToId: true } },
    },
  });
  if (!existing || (scopedProjectId !== null && existing.projectId !== scopedProjectId)) {
    throw new AppError('Task not found.', 404);
  }

  if (user) {
    assertRecordAccess(existing.project, user, 'Task');
  }

  await prisma.task.delete({ where: { id: taskId } });
  return { id: taskId };
};

module.exports = {
  computeTaskSummary,
  listProjectTasks,
  listTasks,
  getTaskById,
  createTask,
  updateTask,
  deleteTask,
};
