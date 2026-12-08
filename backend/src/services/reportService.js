const prisma = require('../config/db');
const AppError = require('../utils/AppError');
const {
  LEAD_SOURCES,
  LEAD_STATUSES,
  PROJECT_PRIORITIES,
  PROJECT_STATUSES,
} = require('../utils/constants');
const { resolveDateRange } = require('../utils/dateRangeHelper');
const { getUtcStartOfToday } = require('../utils/validators');
const { computeTaskSummary } = require('./taskService');

const LEAD_DATE_FIELDS = ['createdAt', 'followUpDate'];
const PROJECT_DATE_FIELDS = ['createdAt', 'startDate', 'deadline'];

const toNumberOrNull = (val) =>
  val !== null && val !== undefined && val !== '' ? Number(val) : null;

const formatDateKey = (value) => {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
};

const pct = (part, total) => (total > 0 ? Math.round((part / total) * 1000) / 10 : 0);

const getLeadReport = async (query = {}) => {
  const {
    search = '',
    status = '',
    source = '',
    dateField = 'createdAt',
  } = query;

  if (!LEAD_DATE_FIELDS.includes(dateField)) {
    throw new AppError(
      `Invalid dateField "${dateField}" for Lead report. Allowed: ${LEAD_DATE_FIELDS.join(', ')}.`,
      400
    );
  }

  const dateRange = resolveDateRange(query);
  const andConditions = [];

  if (dateRange.prismaRange) {
    andConditions.push({ [dateField]: dateRange.prismaRange });
  }

  if (typeof search === 'string' && search.trim()) {
    const term = search.trim();
    andConditions.push({
      OR: [
        { leadName: { contains: term, mode: 'insensitive' } },
        { companyName: { contains: term, mode: 'insensitive' } },
        { email: { contains: term, mode: 'insensitive' } },
        { mobile: { contains: term, mode: 'insensitive' } },
        { interestedService: { contains: term, mode: 'insensitive' } },
      ],
    });
  }

  if (typeof status === 'string' && status.trim()) {
    const trimmedStatus = status.trim();
    if (!LEAD_STATUSES.includes(trimmedStatus)) {
      throw new AppError(`Invalid status filter: ${trimmedStatus}`, 400);
    }
    andConditions.push({ status: trimmedStatus });
  }

  if (typeof source === 'string' && source.trim()) {
    const trimmedSource = source.trim();
    if (!LEAD_SOURCES.includes(trimmedSource)) {
      throw new AppError(`Invalid source filter: ${trimmedSource}`, 400);
    }
    andConditions.push({ source: trimmedSource });
  }

  const where = andConditions.length > 0 ? { AND: andConditions } : {};

  const rows = await prisma.lead.findMany({
    where,
    orderBy: [{ [dateField]: 'desc' }, { createdAt: 'desc' }],
    select: {
      id: true,
      leadName: true,
      companyName: true,
      email: true,
      mobile: true,
      interestedService: true,
      source: true,
      estimatedBudget: true,
      followUpDate: true,
      status: true,
      description: true,
      createdAt: true,
      project: {
        select: {
          id: true,
          projectName: true,
          status: true,
        },
      },
    },
  });

  const todayUtc = getUtcStartOfToday();
  const statusBuckets = new Map(LEAD_STATUSES.map((s) => [s, { label: s, count: 0, budgetTotal: 0 }]));
  const sourceBuckets = new Map(
    LEAD_SOURCES.map((s) => [s, { label: s, count: 0, convertedCount: 0, lostCount: 0, budgetTotal: 0 }])
  );
  const creationDateMap = new Map();
  const followUpDateMap = new Map();

  let totalEstimatedBudget = 0;
  let budgetCount = 0;
  let convertedBudgetTotal = 0;
  let pipelineBudgetTotal = 0;

  const formattedLeads = rows.map((lead) => {
    const budgetNum = toNumberOrNull(lead.estimatedBudget);
    if (budgetNum !== null) {
      totalEstimatedBudget += budgetNum;
      budgetCount += 1;
      if (lead.status === 'Converted') {
        convertedBudgetTotal += budgetNum;
      } else if (lead.status !== 'Lost') {
        pipelineBudgetTotal += budgetNum;
      }
    }

    const sBucket = statusBuckets.get(lead.status);
    if (sBucket) {
      sBucket.count += 1;
      sBucket.budgetTotal += budgetNum || 0;
    }

    const srcBucket = sourceBuckets.get(lead.source);
    if (srcBucket) {
      srcBucket.count += 1;
      srcBucket.budgetTotal += budgetNum || 0;
      if (lead.status === 'Converted') srcBucket.convertedCount += 1;
      if (lead.status === 'Lost') srcBucket.lostCount += 1;
    }

    const createdKey = formatDateKey(lead.createdAt);
    if (createdKey) {
      const cEntry = creationDateMap.get(createdKey) || {
        date: createdKey,
        count: 0,
        convertedCount: 0,
        lostCount: 0,
        budgetTotal: 0,
      };
      cEntry.count += 1;
      if (lead.status === 'Converted') cEntry.convertedCount += 1;
      if (lead.status === 'Lost') cEntry.lostCount += 1;
      cEntry.budgetTotal += budgetNum || 0;
      creationDateMap.set(createdKey, cEntry);
    }

    const followUpKey = formatDateKey(lead.followUpDate);
    if (followUpKey) {
      const fEntry = followUpDateMap.get(followUpKey) || {
        date: followUpKey,
        count: 0,
        overdueCount: 0,
        upcomingCount: 0,
        budgetTotal: 0,
      };
      fEntry.count += 1;
      fEntry.budgetTotal += budgetNum || 0;
      if (lead.status !== 'Converted' && lead.status !== 'Lost') {
        if (new Date(lead.followUpDate) < todayUtc) {
          fEntry.overdueCount += 1;
        } else {
          fEntry.upcomingCount += 1;
        }
      }
      followUpDateMap.set(followUpKey, fEntry);
    }

    return {
      id: lead.id,
      leadCode: `LD-${String(lead.id).padStart(4, '0')}`,
      leadName: lead.leadName,
      companyName: lead.companyName || null,
      email: lead.email,
      mobile: lead.mobile,
      interestedService: lead.interestedService,
      source: lead.source,
      status: lead.status,
      estimatedBudget: budgetNum,
      followUpDate: lead.followUpDate,
      linkedProject: lead.project ? lead.project.projectName : null,
      description: lead.description || null,
      createdAt: lead.createdAt,
    };
  });

  const totalLeads = formattedLeads.length;
  const byStatus = Array.from(statusBuckets.values()).map((item) => ({
    ...item,
    budgetTotal: Math.round(item.budgetTotal * 100) / 100,
    percentage: pct(item.count, totalLeads),
  }));

  const bySource = Array.from(sourceBuckets.values()).map((item) => ({
    ...item,
    budgetTotal: Math.round(item.budgetTotal * 100) / 100,
    percentage: pct(item.count, totalLeads),
  }));

  const convertedCount = statusBuckets.get('Converted')?.count || 0;
  const lostCount = statusBuckets.get('Lost')?.count || 0;
  const activeCount = totalLeads - convertedCount - lostCount;

  const convertedVsLost = [
    {
      label: 'Converted',
      count: convertedCount,
      percentage: pct(convertedCount, totalLeads),
      budgetTotal: Math.round(convertedBudgetTotal * 100) / 100,
    },
    {
      label: 'Lost',
      count: lostCount,
      percentage: pct(lostCount, totalLeads),
      budgetTotal: Math.round((statusBuckets.get('Lost')?.budgetTotal || 0) * 100) / 100,
    },
    {
      label: 'Active Pipeline',
      count: activeCount,
      percentage: pct(activeCount, totalLeads),
      budgetTotal: Math.round(pipelineBudgetTotal * 100) / 100,
    },
  ];

  const creationDateBreakdown = Array.from(creationDateMap.values())
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((item) => ({ ...item, budgetTotal: Math.round(item.budgetTotal * 100) / 100 }));

  const followUpDateBreakdown = Array.from(followUpDateMap.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((item) => ({ ...item, budgetTotal: Math.round(item.budgetTotal * 100) / 100 }));

  return {
    filters: {
      datePreset: dateRange.preset,
      dateLabel: dateRange.label,
      fromDate: dateRange.fromDateIso,
      toDate: dateRange.toDateIso,
      dateField,
      status: status || null,
      source: source || null,
      search: search?.trim() || null,
    },
    summary: {
      totalLeads,
      newLeads: statusBuckets.get('New')?.count || 0,
      contactedLeads: statusBuckets.get('Contacted')?.count || 0,
      followUpLeads: statusBuckets.get('Follow-up')?.count || 0,
      convertedLeads: convertedCount,
      lostLeads: lostCount,
      activePipelineLeads: activeCount,
      conversionRate: pct(convertedCount, totalLeads),
      totalEstimatedBudget: Math.round(totalEstimatedBudget * 100) / 100,
      averageEstimatedBudget:
        budgetCount > 0 ? Math.round((totalEstimatedBudget / budgetCount) * 100) / 100 : 0,
      convertedBudgetTotal: Math.round(convertedBudgetTotal * 100) / 100,
      pipelineBudgetTotal: Math.round(pipelineBudgetTotal * 100) / 100,
    },
    byStatus,
    bySource,
    convertedVsLost,
    creationDateBreakdown,
    followUpDateBreakdown,
    leads: formattedLeads,
  };
};

const getProjectReport = async (query = {}) => {
  const {
    search = '',
    status = '',
    priority = '',
    dateField = 'createdAt',
    overdueOnly = 'false',
  } = query;

  if (!PROJECT_DATE_FIELDS.includes(dateField)) {
    throw new AppError(
      `Invalid dateField "${dateField}" for Project report. Allowed: ${PROJECT_DATE_FIELDS.join(', ')}.`,
      400
    );
  }

  const normalizedOverdueOnly = String(overdueOnly).toLowerCase() === 'true';
  const dateRange = resolveDateRange(query);
  const todayUtc = getUtcStartOfToday();
  const andConditions = [];

  if (dateRange.prismaRange) {
    andConditions.push({ [dateField]: dateRange.prismaRange });
  }

  if (typeof search === 'string' && search.trim()) {
    const term = search.trim();
    andConditions.push({
      OR: [
        { projectName: { contains: term, mode: 'insensitive' } },
        { clientName: { contains: term, mode: 'insensitive' } },
        { companyName: { contains: term, mode: 'insensitive' } },
        { clientEmail: { contains: term, mode: 'insensitive' } },
        { description: { contains: term, mode: 'insensitive' } },
      ],
    });
  }

  if (typeof status === 'string' && status.trim()) {
    const trimmedStatus = status.trim();
    if (!PROJECT_STATUSES.includes(trimmedStatus)) {
      throw new AppError(`Invalid status filter: ${trimmedStatus}`, 400);
    }
    andConditions.push({ status: trimmedStatus });
  }

  if (typeof priority === 'string' && priority.trim()) {
    const trimmedPriority = priority.trim();
    if (!PROJECT_PRIORITIES.includes(trimmedPriority)) {
      throw new AppError(`Invalid priority filter: ${trimmedPriority}`, 400);
    }
    andConditions.push({ priority: trimmedPriority });
  }

  if (normalizedOverdueOnly) {
    andConditions.push({
      deadline: { lt: todayUtc },
      status: { notIn: ['Completed', 'Cancelled'] },
    });
  }

  const where = andConditions.length > 0 ? { AND: andConditions } : {};

  const rows = await prisma.project.findMany({
    where,
    orderBy: [{ [dateField]: 'desc' }, { createdAt: 'desc' }],
    select: {
      id: true,
      projectName: true,
      clientName: true,
      companyName: true,
      clientEmail: true,
      clientPhone: true,
      description: true,
      budget: true,
      startDate: true,
      deadline: true,
      status: true,
      priority: true,
      progress: true,
      createdAt: true,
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

  const statusBuckets = new Map(
    PROJECT_STATUSES.map((s) => [s, { label: s, count: 0, budgetTotal: 0, progressSum: 0 }])
  );
  const priorityBuckets = new Map(
    PROJECT_PRIORITIES.map((p) => [p, { label: p, count: 0, budgetTotal: 0, overdueCount: 0 }])
  );
  const deadlineDateMap = new Map();

  let totalBudget = 0;
  let budgetCount = 0;
  let completedBudgetTotal = 0;
  let activeBudgetTotal = 0;
  let progressSum = 0;
  let overdueProjectsCount = 0;

  let aggTotalTasks = 0;
  let aggCompletedTasks = 0;
  let aggPendingTasks = 0;
  let aggOverdueTasks = 0;
  let aggUpcomingTasks = 0;

  const progressBrackets = [
    { label: 'Not Started (0%)', count: 0 },
    { label: 'Early Stage (1%–49%)', count: 0 },
    { label: 'Advanced (50%–99%)', count: 0 },
    { label: 'Full Progress (100%)', count: 0 },
  ];

  const overdueProjectsList = [];

  const formattedProjects = rows.map((project) => {
    const budgetNum = toNumberOrNull(project.budget);
    const taskSummary = computeTaskSummary(project.tasks || []);
    const projectProgress = project.progress ?? 0;

    const isOverdue = Boolean(
      project.deadline &&
        new Date(project.deadline) < todayUtc &&
        project.status !== 'Completed' &&
        project.status !== 'Cancelled'
    );

    if (isOverdue) {
      overdueProjectsCount += 1;
      const daysOverdue = Math.max(
        1,
        Math.floor((todayUtc.getTime() - new Date(project.deadline).getTime()) / 86400000)
      );
      overdueProjectsList.push({
        id: project.id,
        projectCode: `PRJ-${String(project.id).padStart(4, '0')}`,
        projectName: project.projectName,
        clientName: project.clientName,
        status: project.status,
        priority: project.priority,
        budget: budgetNum,
        progress: projectProgress,
        taskCompletionPercent: taskSummary.completionPercent,
        deadline: project.deadline,
        daysOverdue,
      });
    }

    if (budgetNum !== null) {
      totalBudget += budgetNum;
      budgetCount += 1;
      if (project.status === 'Completed') {
        completedBudgetTotal += budgetNum;
      } else if (project.status !== 'Cancelled') {
        activeBudgetTotal += budgetNum;
      }
    }

    progressSum += projectProgress;

    if (projectProgress === 0) progressBrackets[0].count += 1;
    else if (projectProgress < 50) progressBrackets[1].count += 1;
    else if (projectProgress < 100) progressBrackets[2].count += 1;
    else progressBrackets[3].count += 1;

    aggTotalTasks += taskSummary.totalTasks;
    aggCompletedTasks += taskSummary.completedTasks;
    aggPendingTasks += taskSummary.pendingTasks;
    aggOverdueTasks += taskSummary.overdueTasks;
    aggUpcomingTasks += taskSummary.upcomingTasks;

    const sBucket = statusBuckets.get(project.status);
    if (sBucket) {
      sBucket.count += 1;
      sBucket.budgetTotal += budgetNum || 0;
      sBucket.progressSum += projectProgress;
    }

    const pBucket = priorityBuckets.get(project.priority);
    if (pBucket) {
      pBucket.count += 1;
      pBucket.budgetTotal += budgetNum || 0;
      if (isOverdue) pBucket.overdueCount += 1;
    }

    const deadlineKey = formatDateKey(project.deadline);
    if (deadlineKey) {
      const dEntry = deadlineDateMap.get(deadlineKey) || {
        date: deadlineKey,
        count: 0,
        overdueCount: 0,
        budgetTotal: 0,
      };
      dEntry.count += 1;
      if (isOverdue) dEntry.overdueCount += 1;
      dEntry.budgetTotal += budgetNum || 0;
      deadlineDateMap.set(deadlineKey, dEntry);
    }

    return {
      id: project.id,
      projectCode: `PRJ-${String(project.id).padStart(4, '0')}`,
      projectName: project.projectName,
      clientName: project.clientName,
      companyName: project.companyName || null,
      clientEmail: project.clientEmail,
      clientPhone: project.clientPhone,
      status: project.status,
      priority: project.priority,
      budget: budgetNum,
      progress: projectProgress,
      taskTotal: taskSummary.totalTasks,
      taskCompleted: taskSummary.completedTasks,
      taskPending: taskSummary.pendingTasks,
      taskOverdue: taskSummary.overdueTasks,
      taskCompletionPercent: taskSummary.completionPercent,
      startDate: project.startDate,
      deadline: project.deadline,
      isOverdue,
      linkedLead: project.lead ? project.lead.leadName : null,
      description: project.description || null,
      createdAt: project.createdAt,
    };
  });

  const totalProjects = formattedProjects.length;
  const byStatus = Array.from(statusBuckets.values()).map((item) => ({
    label: item.label,
    count: item.count,
    percentage: pct(item.count, totalProjects),
    budgetTotal: Math.round(item.budgetTotal * 100) / 100,
    avgProgress: item.count > 0 ? Math.round(item.progressSum / item.count) : 0,
  }));

  const byPriority = Array.from(priorityBuckets.values()).map((item) => ({
    ...item,
    budgetTotal: Math.round(item.budgetTotal * 100) / 100,
    percentage: pct(item.count, totalProjects),
  }));

  const timelineBreakdown = Array.from(deadlineDateMap.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((item) => ({ ...item, budgetTotal: Math.round(item.budgetTotal * 100) / 100 }));

  const averageProjectProgress = totalProjects > 0 ? Math.round(progressSum / totalProjects) : 0;
  const overallTaskCompletionPercent =
    aggTotalTasks > 0 ? Math.round((aggCompletedTasks / aggTotalTasks) * 100) : 0;

  return {
    filters: {
      datePreset: dateRange.preset,
      dateLabel: dateRange.label,
      fromDate: dateRange.fromDateIso,
      toDate: dateRange.toDateIso,
      dateField,
      status: status || null,
      priority: priority || null,
      overdueOnly: normalizedOverdueOnly,
      search: search?.trim() || null,
    },
    summary: {
      totalProjects,
      planningProjects: statusBuckets.get('Planning')?.count || 0,
      inProgressProjects: statusBuckets.get('In Progress')?.count || 0,
      onHoldProjects: statusBuckets.get('On Hold')?.count || 0,
      completedProjects: statusBuckets.get('Completed')?.count || 0,
      cancelledProjects: statusBuckets.get('Cancelled')?.count || 0,
      overdueProjects: overdueProjectsCount,
      totalBudget: Math.round(totalBudget * 100) / 100,
      averageBudget: budgetCount > 0 ? Math.round((totalBudget / budgetCount) * 100) / 100 : 0,
      completedBudgetTotal: Math.round(completedBudgetTotal * 100) / 100,
      activeBudgetTotal: Math.round(activeBudgetTotal * 100) / 100,
      averageProjectProgress,
      overallTaskCompletionPercent,
    },
    taskStats: {
      totalTasks: aggTotalTasks,
      completedTasks: aggCompletedTasks,
      pendingTasks: aggPendingTasks,
      overdueTasks: aggOverdueTasks,
      upcomingTasks: aggUpcomingTasks,
      completionPercent: overallTaskCompletionPercent,
    },
    byStatus,
    byPriority,
    progressSummary: progressBrackets.map((b) => ({
      ...b,
      percentage: pct(b.count, totalProjects),
    })),
    timelineBreakdown,
    overdueProjects: overdueProjectsList.sort((a, b) => b.daysOverdue - a.daysOverdue),
    projects: formattedProjects,
  };
};

const getDashboardReport = async (query = {}) => {
  const dateRange = resolveDateRange(query);
  const subQuery = {
    datePreset: dateRange.preset,
    ...(dateRange.preset === 'custom'
      ? {
          fromDate: dateRange.fromDateIso || '',
          toDate: dateRange.toDateIso || '',
        }
      : {}),
    dateField: 'createdAt',
  };

  const [leadReport, projectReport, tasks] = await Promise.all([
    getLeadReport(subQuery),
    getProjectReport(subQuery),
    prisma.task.findMany({
      where: dateRange.prismaRange ? { createdAt: dateRange.prismaRange } : {},
      select: {
        id: true,
        status: true,
        dueDate: true,
      },
    }),
  ]);

  const taskSummary = computeTaskSummary(tasks);

  return {
    filters: {
      datePreset: dateRange.preset,
      dateLabel: dateRange.label,
      fromDate: dateRange.fromDateIso,
      toDate: dateRange.toDateIso,
    },
    kpis: {
      totalLeads: leadReport.summary.totalLeads,
      convertedLeads: leadReport.summary.convertedLeads,
      lostLeads: leadReport.summary.lostLeads,
      leadConversionRate: leadReport.summary.conversionRate,
      totalLeadBudget: leadReport.summary.totalEstimatedBudget,
      totalProjects: projectReport.summary.totalProjects,
      completedProjects: projectReport.summary.completedProjects,
      overdueProjects: projectReport.summary.overdueProjects,
      totalProjectBudget: projectReport.summary.totalBudget,
      averageProjectProgress: projectReport.summary.averageProjectProgress,
      totalTasks: taskSummary.totalTasks,
      pendingTasks: taskSummary.pendingTasks,
      completedTasks: taskSummary.completedTasks,
      overdueTasks: taskSummary.overdueTasks,
      taskCompletionPercent: taskSummary.completionPercent,
    },
    leadBreakdown: {
      byStatus: leadReport.byStatus,
      bySource: leadReport.bySource,
      convertedVsLost: leadReport.convertedVsLost,
    },
    projectBreakdown: {
      byStatus: projectReport.byStatus,
      byPriority: projectReport.byPriority,
      progressSummary: projectReport.progressSummary,
    },
    overdueProjects: projectReport.overdueProjects,
    recentLeads: leadReport.leads.slice(0, 10),
    recentProjects: projectReport.projects.slice(0, 10),
  };
};

module.exports = {
  getLeadReport,
  getProjectReport,
  getDashboardReport,
};
