const prisma = require('../config/db');
const {
  LEAD_SOURCES,
  LEAD_STATUSES,
  PROJECT_PRIORITIES,
  PROJECT_STATUSES,
} = require('../utils/constants');
const { formatProject } = require('./projectService');
const { getAccessScopeWhere, combineWhereWithScope } = require('../utils/accessControl');
const { getUtcStartOfToday } = require('../utils/validators');

const parseLimit = (rawLimit, fallback = 5) => {
  const parsed = Number.parseInt(rawLimit, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.min(20, parsed);
};

const buildDistribution = (labels, groupedRows, key) => {
  const countMap = new Map(groupedRows.map((row) => [row[key], row._count._all]));
  return labels.map((label) => ({
    label,
    count: countMap.get(label) || 0,
  }));
};

const getCountFromDistribution = (distribution, label) => {
  const match = distribution.find((item) => item.label === label);
  return match ? match.count : 0;
};

const sumCounts = (distribution) =>
  distribution.reduce((total, item) => total + item.count, 0);

const getDashboardStats = async (user = null) => {
  const todayUtc = getUtcStartOfToday();
  const leadScope = user ? getAccessScopeWhere(user) : {};
  const projectScope = user ? getAccessScopeWhere(user) : {};
  const taskScope = Object.keys(projectScope).length > 0 ? { project: projectScope } : {};

  const [
    leadStatusRows,
    leadSourceRows,
    projectStatusRows,
    projectPriorityRows,
    budgetAggregate,
    totalTasks,
    completedTasks,
    overdueTasks,
  ] = await Promise.all([
    prisma.lead.groupBy({ by: ['status'], where: leadScope, _count: { _all: true } }),
    prisma.lead.groupBy({ by: ['source'], where: leadScope, _count: { _all: true } }),
    prisma.project.groupBy({ by: ['status'], where: projectScope, _count: { _all: true } }),
    prisma.project.groupBy({ by: ['priority'], where: projectScope, _count: { _all: true } }),
    prisma.project.aggregate({ where: projectScope, _sum: { budget: true } }),
    prisma.task.count({ where: taskScope }),
    prisma.task.count({ where: combineWhereWithScope({ status: 'Completed' }, taskScope) }),
    prisma.task.count({
      where: combineWhereWithScope(
        { status: { not: 'Completed' }, dueDate: { lt: todayUtc } },
        taskScope
      ),
    }),
  ]);

  const leadsByStatus = buildDistribution(LEAD_STATUSES, leadStatusRows, 'status');
  const leadsBySource = buildDistribution(LEAD_SOURCES, leadSourceRows, 'source');
  const projectsByStatus = buildDistribution(PROJECT_STATUSES, projectStatusRows, 'status');
  const projectsByPriority = buildDistribution(
    PROJECT_PRIORITIES,
    projectPriorityRows,
    'priority'
  );

  const kpis = {
    totalLeads: sumCounts(leadsByStatus),
    newLeads: getCountFromDistribution(leadsByStatus, 'New'),
    convertedLeads: getCountFromDistribution(leadsByStatus, 'Converted'),
    lostLeads: getCountFromDistribution(leadsByStatus, 'Lost'),
    totalProjects: sumCounts(projectsByStatus),
    planningProjects: getCountFromDistribution(projectsByStatus, 'Planning'),
    inProgressProjects: getCountFromDistribution(projectsByStatus, 'In Progress'),
    completedProjects: getCountFromDistribution(projectsByStatus, 'Completed'),
    totalProjectBudget:
      budgetAggregate._sum?.budget !== null && budgetAggregate._sum?.budget !== undefined
        ? Number(budgetAggregate._sum.budget)
        : 0,
    totalTasks,
    pendingTasks: totalTasks - completedTasks,
    completedTasks,
    overdueTasks,
  };

  return {
    kpis,
    charts: {
      leadsByStatus,
      leadsBySource,
      projectsByStatus,
      projectsByPriority,
    },
  };
};

const getRecentLeads = async (rawLimit, user = null) => {
  const limit = parseLimit(rawLimit, 5);
  const leadScope = user ? getAccessScopeWhere(user) : {};
  const rows = await prisma.lead.findMany({
    where: leadScope,
    orderBy: { createdAt: 'desc' },
    take: limit,
    include: {
      project: {
        select: { id: true, projectName: true, status: true },
      },
    },
  });

  return rows.map((lead) => ({
    ...lead,
    estimatedBudget:
      lead.estimatedBudget !== null && lead.estimatedBudget !== undefined
        ? Number(lead.estimatedBudget)
        : null,
  }));
};

const getRecentProjects = async (rawLimit, user = null) => {
  const limit = parseLimit(rawLimit, 5);
  const projectScope = user ? getAccessScopeWhere(user) : {};
  const rows = await prisma.project.findMany({
    where: projectScope,
    orderBy: { createdAt: 'desc' },
    take: limit,
    include: {
      lead: {
        select: { id: true, leadName: true, status: true },
      },
    },
  });

  return rows.map(formatProject);
};

const getUpcomingFollowups = async (rawLimit, user = null) => {
  const limit = parseLimit(rawLimit, 5);
  const todayUtc = getUtcStartOfToday();
  const leadScope = user ? getAccessScopeWhere(user) : {};

  const rows = await prisma.lead.findMany({
    where: combineWhereWithScope(
      {
        followUpDate: {
          gte: todayUtc,
        },
        status: {
          notIn: ['Converted', 'Lost'],
        },
      },
      leadScope
    ),
    orderBy: { followUpDate: 'asc' },
    take: limit,
    select: {
      id: true,
      leadName: true,
      companyName: true,
      email: true,
      mobile: true,
      interestedService: true,
      status: true,
      followUpDate: true,
    },
  });

  return rows;
};

const getUpcomingDeadlines = async (rawLimit, user = null) => {
  const limit = parseLimit(rawLimit, 5);
  const todayUtc = getUtcStartOfToday();
  const projectScope = user ? getAccessScopeWhere(user) : {};

  const rows = await prisma.project.findMany({
    where: combineWhereWithScope(
      {
        deadline: {
          gte: todayUtc,
        },
        status: {
          notIn: ['Completed', 'Cancelled'],
        },
      },
      projectScope
    ),
    orderBy: { deadline: 'asc' },
    take: limit,
    select: {
      id: true,
      projectName: true,
      clientName: true,
      companyName: true,
      status: true,
      priority: true,
      progress: true,
      deadline: true,
    },
  });

  return rows;
};

module.exports = {
  getDashboardStats,
  getRecentLeads,
  getRecentProjects,
  getUpcomingFollowups,
  getUpcomingDeadlines,
};
