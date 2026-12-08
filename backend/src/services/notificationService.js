const prisma = require('../config/db');
const AppError = require('../utils/AppError');
const { NOTIFICATION_TYPES } = require('../utils/constants');
const { getUtcStartOfToday, parsePositiveInt } = require('../utils/validators');

const REMINDER_WINDOW_DAYS = 3;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

let activeGenerationPromise = null;

const toUtcDateKey = (date) => new Date(date).toISOString().slice(0, 10);

const formatUtcDateLabel = (date) =>
  new Date(date).toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });

const buildReminderKey = (type, entityType, entityId, targetDate) =>
  `${type}:${entityType}:${entityId}:${toUtcDateKey(targetDate)}`;

const buildEmployeeReminderKey = (baseKey, employeeId) =>
  `${baseKey}:USER:${employeeId}`;

const isEligibleActiveEmployee = (assignee) =>
  Boolean(assignee && assignee.isActive && String(assignee.role || '').toUpperCase() === 'EMPLOYEE');

const pushReminderCandidates = (candidates, basePayload, adminUserId, assignee) => {
  const baseKey = buildReminderKey(
    basePayload.type,
    basePayload.entityType,
    basePayload.entityId,
    basePayload.targetDate
  );

  candidates.push({
    ...basePayload,
    reminderKey: baseKey,
    userId: adminUserId,
  });

  if (isEligibleActiveEmployee(assignee) && assignee.id !== adminUserId) {
    candidates.push({
      ...basePayload,
      reminderKey: buildEmployeeReminderKey(baseKey, assignee.id),
      userId: assignee.id,
    });
  }
};

const runReminderGeneration = async (callerUser = null) => {
  const settings = await prisma.systemSetting.upsert({
    where: { settingKey: 'DEFAULT' },
    update: {},
    create: { settingKey: 'DEFAULT' },
  });

  if (!settings.notificationsEnabled) {
    const unreadWhere = callerUser?.id
      ? { userId: callerUser.id, isRead: false }
      : { isRead: false };
    const unreadCount = await prisma.notification.count({ where: unreadWhere });
    return {
      scannedCount: 0,
      createdCount: 0,
      unreadCount,
      notificationsEnabled: false,
    };
  }

  const windowDays = Math.min(
    30,
    Math.max(1, Number(settings.reminderWindowDays) || REMINDER_WINDOW_DAYS)
  );
  const todayUtc = getUtcStartOfToday();
  const upcomingEndUtc = new Date(todayUtc.getTime() + windowDays * MS_PER_DAY);

  const [
    adminUser,
    upcomingLeads,
    overdueLeads,
    upcomingProjects,
    upcomingTasks,
    overdueTasks,
  ] = await Promise.all([
    prisma.user.findFirst({
      where: { role: 'ADMIN', isActive: true },
      orderBy: { id: 'asc' },
      select: { id: true },
    }),
    settings.enableLeadUpcomingReminders
      ? prisma.lead.findMany({
          where: {
            followUpDate: { gte: todayUtc, lt: upcomingEndUtc },
            status: { notIn: ['Converted', 'Lost'] },
          },
          select: {
            id: true,
            leadName: true,
            companyName: true,
            followUpDate: true,
            status: true,
            assignedTo: { select: { id: true, role: true, isActive: true } },
          },
        })
      : [],
    settings.enableLeadOverdueReminders
      ? prisma.lead.findMany({
          where: {
            followUpDate: { lt: todayUtc },
            status: { notIn: ['Converted', 'Lost'] },
          },
          select: {
            id: true,
            leadName: true,
            companyName: true,
            followUpDate: true,
            status: true,
            assignedTo: { select: { id: true, role: true, isActive: true } },
          },
        })
      : [],
    settings.enableProjectDeadlineReminders
      ? prisma.project.findMany({
          where: {
            deadline: { gte: todayUtc, lt: upcomingEndUtc },
            status: { notIn: ['Completed', 'Cancelled'] },
          },
          select: {
            id: true,
            projectName: true,
            clientName: true,
            deadline: true,
            status: true,
            assignedTo: { select: { id: true, role: true, isActive: true } },
          },
        })
      : [],
    settings.enableTaskUpcomingReminders
      ? prisma.task.findMany({
          where: {
            dueDate: { gte: todayUtc, lt: upcomingEndUtc },
            status: { not: 'Completed' },
          },
          select: {
            id: true,
            title: true,
            projectId: true,
            dueDate: true,
            project: {
              select: {
                projectName: true,
                assignedTo: { select: { id: true, role: true, isActive: true } },
              },
            },
          },
        })
      : [],
    settings.enableTaskOverdueReminders
      ? prisma.task.findMany({
          where: {
            dueDate: { lt: todayUtc },
            status: { not: 'Completed' },
          },
          select: {
            id: true,
            title: true,
            projectId: true,
            dueDate: true,
            project: {
              select: {
                projectName: true,
                assignedTo: { select: { id: true, role: true, isActive: true } },
              },
            },
          },
        })
      : [],
  ]);

  const adminUserId = adminUser ? adminUser.id : null;
  const candidates = [];

  for (const lead of upcomingLeads) {
    const companySuffix = lead.companyName ? ` (${lead.companyName})` : '';
    pushReminderCandidates(
      candidates,
      {
        type: 'LEAD_FOLLOWUP_UPCOMING',
        title: `Upcoming Follow-up: ${lead.leadName}`,
        message: `Lead ${lead.leadName}${companySuffix} has a scheduled follow-up on ${formatUtcDateLabel(
          lead.followUpDate
        )}.`,
        entityType: 'LEAD',
        entityId: lead.id,
        linkPath: `/leads/${lead.id}`,
        targetDate: lead.followUpDate,
      },
      adminUserId,
      lead.assignedTo
    );
  }

  for (const lead of overdueLeads) {
    const companySuffix = lead.companyName ? ` (${lead.companyName})` : '';
    pushReminderCandidates(
      candidates,
      {
        type: 'LEAD_FOLLOWUP_OVERDUE',
        title: `Overdue Follow-up: ${lead.leadName}`,
        message: `Follow-up for ${lead.leadName}${companySuffix} was due on ${formatUtcDateLabel(
          lead.followUpDate
        )}.`,
        entityType: 'LEAD',
        entityId: lead.id,
        linkPath: `/leads/${lead.id}`,
        targetDate: lead.followUpDate,
      },
      adminUserId,
      lead.assignedTo
    );
  }

  for (const project of upcomingProjects) {
    pushReminderCandidates(
      candidates,
      {
        type: 'PROJECT_DEADLINE_UPCOMING',
        title: `Upcoming Deadline: ${project.projectName}`,
        message: `Project "${project.projectName}" for ${project.clientName} has a deadline on ${formatUtcDateLabel(
          project.deadline
        )}.`,
        entityType: 'PROJECT',
        entityId: project.id,
        linkPath: `/projects/${project.id}`,
        targetDate: project.deadline,
      },
      adminUserId,
      project.assignedTo
    );
  }

  for (const task of upcomingTasks) {
    const projectLabel = task.project?.projectName ? ` in "${task.project.projectName}"` : '';
    pushReminderCandidates(
      candidates,
      {
        type: 'TASK_DUE_UPCOMING',
        title: `Upcoming Task Due: ${task.title}`,
        message: `Task "${task.title}"${projectLabel} is due on ${formatUtcDateLabel(task.dueDate)}.`,
        entityType: 'TASK',
        entityId: task.id,
        linkPath: `/projects/${task.projectId}`,
        targetDate: task.dueDate,
      },
      adminUserId,
      task.project?.assignedTo
    );
  }

  for (const task of overdueTasks) {
    const projectLabel = task.project?.projectName ? ` in "${task.project.projectName}"` : '';
    pushReminderCandidates(
      candidates,
      {
        type: 'TASK_OVERDUE',
        title: `Overdue Task: ${task.title}`,
        message: `Task "${task.title}"${projectLabel} was due on ${formatUtcDateLabel(task.dueDate)}.`,
        entityType: 'TASK',
        entityId: task.id,
        linkPath: `/projects/${task.projectId}`,
        targetDate: task.dueDate,
      },
      adminUserId,
      task.project?.assignedTo
    );
  }

  let createdCount = 0;
  if (candidates.length > 0) {
    const inserted = await prisma.notification.createMany({
      data: candidates,
      skipDuplicates: true,
    });
    createdCount = inserted.count;
  }

  const unreadUserId = callerUser?.id || adminUserId;
  const unreadWhere = unreadUserId
    ? { userId: unreadUserId, isRead: false }
    : { isRead: false };
  const unreadCount = await prisma.notification.count({ where: unreadWhere });

  return {
    scannedCount: candidates.length,
    createdCount,
    unreadCount,
  };
};

const generateReminderNotifications = async (callerUser = null) => {
  if (activeGenerationPromise) {
    return activeGenerationPromise;
  }

  activeGenerationPromise = runReminderGeneration(callerUser).finally(() => {
    activeGenerationPromise = null;
  });

  return activeGenerationPromise;
};

const listNotifications = async (query = {}, user = null) => {
  const { status = 'all', type = '', page = 1, limit = 15 } = query;
  const pageNum = Math.max(1, Number.parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, Number.parseInt(limit, 10) || 15));

  const userScope = user?.id ? { userId: user.id } : {};
  const where = { ...userScope };
  const normalizedStatus = typeof status === 'string' ? status.trim().toLowerCase() : 'all';

  if (normalizedStatus === 'unread') {
    where.isRead = false;
  } else if (normalizedStatus === 'read') {
    where.isRead = true;
  } else if (normalizedStatus !== 'all' && normalizedStatus !== '') {
    throw new AppError('Invalid status filter. Allowed values: all, unread, read.', 400);
  }

  if (typeof type === 'string' && type.trim()) {
    const trimmedType = type.trim().toUpperCase();
    if (!NOTIFICATION_TYPES.includes(trimmedType)) {
      throw new AppError(`Invalid notification type filter: ${trimmedType}`, 400);
    }
    where.type = trimmedType;
  }

  const [total, notifications, unreadCount] = await Promise.all([
    prisma.notification.count({ where }),
    prisma.notification.findMany({
      where,
      orderBy: [{ isRead: 'asc' }, { createdAt: 'desc' }, { id: 'desc' }],
      skip: (pageNum - 1) * limitNum,
      take: limitNum,
    }),
    prisma.notification.count({ where: { ...userScope, isRead: false } }),
  ]);

  return {
    notifications,
    unreadCount,
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.max(1, Math.ceil(total / limitNum)),
    },
  };
};

const getUnreadCount = async (user = null) => {
  const userScope = user?.id ? { userId: user.id } : {};
  const unreadCount = await prisma.notification.count({
    where: { ...userScope, isRead: false },
  });
  return { unreadCount };
};

const markAsRead = async (rawId, user = null) => {
  const id = parsePositiveInt(rawId, 'notification ID');
  const existing = await prisma.notification.findUnique({ where: { id } });

  if (!existing) {
    throw new AppError('Notification not found.', 404);
  }

  if (user?.id && existing.userId !== user.id) {
    throw new AppError(
      'Access denied. You do not have permission to access this notification.',
      403
    );
  }

  const notification = existing.isRead
    ? existing
    : await prisma.notification.update({
        where: { id },
        data: { isRead: true, readAt: new Date() },
      });

  const userScope = user?.id ? { userId: user.id } : {};
  const unreadCount = await prisma.notification.count({
    where: { ...userScope, isRead: false },
  });
  return { notification, unreadCount };
};

const markAllAsRead = async (user = null) => {
  const userScope = user?.id ? { userId: user.id } : {};
  const result = await prisma.notification.updateMany({
    where: { ...userScope, isRead: false },
    data: { isRead: true, readAt: new Date() },
  });

  return {
    updatedCount: result.count,
    unreadCount: 0,
  };
};

module.exports = {
  generateReminderNotifications,
  listNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
};
