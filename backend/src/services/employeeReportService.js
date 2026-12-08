const prisma = require('../config/db');
const AppError = require('../utils/AppError');
const {
  ACTIVITY_TYPES,
  LEAD_SOURCES,
  LEAD_STATUSES,
  PROJECT_PRIORITIES,
  PROJECT_STATUSES,
} = require('../utils/constants');
const { resolveDateRange } = require('../utils/dateRangeHelper');
const { getUtcStartOfToday, parsePositiveInt } = require('../utils/validators');
const { computeTaskSummary } = require('./taskService');

const ALLOWED_EMPLOYEE_SORT_FIELDS = [
  'assignedLeads',
  'convertedLeads',
  'conversionRate',
  'assignedProjects',
  'completedProjects',
  'assignedTasks',
  'completedTasks',
  'taskCompletionRate',
  'totalProjectBudget',
  'activitiesLogged',
  'name',
];

const METRIC_BASIS_NOTE =
  'Lead, Project, and Task metrics reflect current record assignment within the selected date range (historical reassignment history is not stored). Activity counts reflect reliable creator attribution (LeadActivity.userId).';

const toNumberOrNull = (val) =>
  val !== null && val !== undefined && val !== '' ? Number(val) : null;

const round2 = (num) => Math.round((Number(num) || 0) * 100) / 100;

const pct = (part, total) => (total > 0 ? Math.round((part / total) * 1000) / 10 : 0);

const formatDateKey = (value) => {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
};

const formatEmployeeCode = (id) => `EMP-${String(id).padStart(4, '0')}`;

const parseEmployeeReportFilters = (query = {}) => {
  const {
    employeeId: rawEmployeeId = '',
    leadStatus = '',
    projectStatus = '',
    search = '',
    sortBy = 'assignedLeads',
    sortOrder = 'desc',
  } = query;

  const dateRange = resolveDateRange(query);

  let employeeId = null;
  if (rawEmployeeId !== undefined && rawEmployeeId !== null && String(rawEmployeeId).trim() !== '') {
    employeeId = parsePositiveInt(rawEmployeeId, 'employee ID');
  }

  let normalizedLeadStatus = null;
  if (typeof leadStatus === 'string' && leadStatus.trim()) {
    const trimmed = leadStatus.trim();
    if (!LEAD_STATUSES.includes(trimmed)) {
      throw new AppError(`Invalid leadStatus filter: ${trimmed}`, 400);
    }
    normalizedLeadStatus = trimmed;
  }

  let normalizedProjectStatus = null;
  if (typeof projectStatus === 'string' && projectStatus.trim()) {
    const trimmed = projectStatus.trim();
    if (!PROJECT_STATUSES.includes(trimmed)) {
      throw new AppError(`Invalid projectStatus filter: ${trimmed}`, 400);
    }
    normalizedProjectStatus = trimmed;
  }

  const normalizedSortBy = ALLOWED_EMPLOYEE_SORT_FIELDS.includes(sortBy)
    ? sortBy
    : 'assignedLeads';
  const normalizedSortOrder = String(sortOrder).toLowerCase() === 'asc' ? 'asc' : 'desc';
  const normalizedSearch = typeof search === 'string' && search.trim() ? search.trim() : null;

  return {
    dateRange,
    employeeId,
    leadStatus: normalizedLeadStatus,
    projectStatus: normalizedProjectStatus,
    search: normalizedSearch,
    sortBy: normalizedSortBy,
    sortOrder: normalizedSortOrder,
  };
};

const buildScopedRecordWheres = ({ dateRange, leadStatus, projectStatus }) => {
  const leadWhere = {};
  if (dateRange.prismaRange) leadWhere.createdAt = dateRange.prismaRange;
  if (leadStatus) leadWhere.status = leadStatus;

  const projectWhere = {};
  if (dateRange.prismaRange) projectWhere.createdAt = dateRange.prismaRange;
  if (projectStatus) projectWhere.status = projectStatus;

  const taskWhere = {};
  if (dateRange.prismaRange) taskWhere.createdAt = dateRange.prismaRange;
  if (projectStatus) taskWhere.project = { status: projectStatus };

  const activityWhere = {};
  if (dateRange.prismaRange) activityWhere.activityDate = dateRange.prismaRange;

  return { leadWhere, projectWhere, taskWhere, activityWhere };
};

const getEmployeePerformanceOverview = async (query = {}) => {
  const filters = parseEmployeeReportFilters(query);
  const { dateRange, employeeId, leadStatus, projectStatus, search, sortBy, sortOrder } = filters;

  const employeeWhere = { role: 'EMPLOYEE' };
  if (employeeId !== null) {
    employeeWhere.id = employeeId;
  }
  if (search) {
    employeeWhere.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { email: { contains: search, mode: 'insensitive' } },
    ];
  }

  const { leadWhere, projectWhere, taskWhere, activityWhere } = buildScopedRecordWheres(filters);
  const todayUtc = getUtcStartOfToday();

  const [employeeRows, leadRows, projectRows, taskRows, activityRows] = await Promise.all([
    prisma.user.findMany({
      where: employeeWhere,
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        designation: true,
        isActive: true,
        deactivatedAt: true,
        createdAt: true,
      },
    }),
    prisma.lead.findMany({
      where: leadWhere,
      select: {
        id: true,
        status: true,
        assignedToId: true,
        estimatedBudget: true,
        followUpDate: true,
      },
    }),
    prisma.project.findMany({
      where: projectWhere,
      select: {
        id: true,
        status: true,
        budget: true,
        assignedToId: true,
      },
    }),
    prisma.task.findMany({
      where: taskWhere,
      select: {
        id: true,
        status: true,
        dueDate: true,
        assignedToId: true,
        project: {
          select: {
            assignedToId: true,
          },
        },
      },
    }),
    prisma.leadActivity.findMany({
      where: activityWhere,
      select: {
        id: true,
        userId: true,
      },
    }),
  ]);

  if (employeeId !== null && employeeRows.length === 0 && !search) {
    throw new AppError('Employee not found.', 404);
  }

  const employeeStatsMap = new Map();
  employeeRows.forEach((emp) => {
    employeeStatsMap.set(emp.id, {
      id: emp.id,
      employeeCode: formatEmployeeCode(emp.id),
      name: emp.name,
      email: emp.email,
      phone: emp.phone || null,
      designation: emp.designation || null,
      isActive: emp.isActive,
      deactivatedAt: emp.deactivatedAt || null,
      createdAt: emp.createdAt,
      assignedLeads: 0,
      convertedLeads: 0,
      lostLeads: 0,
      activePipelineLeads: 0,
      conversionRate: 0,
      totalLeadBudget: 0,
      followUpsScheduled: 0,
      followUpsUpcoming: 0,
      followUpsOverdue: 0,
      leadsWithoutFollowUp: 0,
      assignedProjects: 0,
      completedProjects: 0,
      inProgressProjects: 0,
      pendingOrOnHoldProjects: 0,
      cancelledProjects: 0,
      totalProjectBudget: 0,
      assignedTasks: 0,
      completedTasks: 0,
      pendingTasks: 0,
      overdueTasks: 0,
      taskCompletionRate: 0,
      activitiesLogged: 0,
    });
  });

  const unattributedCounts = {
    leadsWithoutAssignee: 0,
    projectsWithoutAssignee: 0,
    tasksWithoutProjectAssignee: 0,
    activitiesWithoutCreator: 0,
  };

  for (const lead of leadRows) {
    if (!lead.assignedToId) {
      unattributedCounts.leadsWithoutAssignee += 1;
      continue;
    }
    const bucket = employeeStatsMap.get(lead.assignedToId);
    if (!bucket) continue;

    bucket.assignedLeads += 1;
    if (lead.status === 'Converted') {
      bucket.convertedLeads += 1;
    } else if (lead.status === 'Lost') {
      bucket.lostLeads += 1;
    } else {
      bucket.activePipelineLeads += 1;
    }

    const budgetVal = toNumberOrNull(lead.estimatedBudget);
    if (budgetVal !== null) {
      bucket.totalLeadBudget += budgetVal;
    }

    if (lead.followUpDate) {
      bucket.followUpsScheduled += 1;
      if (lead.status !== 'Converted' && lead.status !== 'Lost') {
        if (new Date(lead.followUpDate) < todayUtc) {
          bucket.followUpsOverdue += 1;
        } else {
          bucket.followUpsUpcoming += 1;
        }
      }
    } else {
      bucket.leadsWithoutFollowUp += 1;
    }
  }

  for (const project of projectRows) {
    if (!project.assignedToId) {
      unattributedCounts.projectsWithoutAssignee += 1;
      continue;
    }
    const bucket = employeeStatsMap.get(project.assignedToId);
    if (!bucket) continue;

    bucket.assignedProjects += 1;
    if (project.status === 'Completed') {
      bucket.completedProjects += 1;
    } else if (project.status === 'In Progress') {
      bucket.inProgressProjects += 1;
    } else if (project.status === 'Planning' || project.status === 'On Hold') {
      bucket.pendingOrOnHoldProjects += 1;
    } else if (project.status === 'Cancelled') {
      bucket.cancelledProjects += 1;
    }

    const budgetVal = toNumberOrNull(project.budget);
    if (budgetVal !== null) {
      bucket.totalProjectBudget += budgetVal;
    }
  }

  for (const task of taskRows) {
    const ownerId = task.project?.assignedToId ?? task.assignedToId ?? null;
    if (!ownerId) {
      unattributedCounts.tasksWithoutProjectAssignee += 1;
      continue;
    }
    const bucket = employeeStatsMap.get(ownerId);
    if (!bucket) continue;

    bucket.assignedTasks += 1;
    if (task.status === 'Completed') {
      bucket.completedTasks += 1;
    } else {
      bucket.pendingTasks += 1;
      if (task.dueDate && new Date(task.dueDate) < todayUtc) {
        bucket.overdueTasks += 1;
      }
    }
  }

  for (const activity of activityRows) {
    if (!activity.userId) {
      unattributedCounts.activitiesWithoutCreator += 1;
      continue;
    }
    const bucket = employeeStatsMap.get(activity.userId);
    if (bucket) {
      bucket.activitiesLogged += 1;
    }
  }

  const employees = Array.from(employeeStatsMap.values()).map((emp) => ({
    ...emp,
    totalLeadBudget: round2(emp.totalLeadBudget),
    totalProjectBudget: round2(emp.totalProjectBudget),
    conversionRate: pct(emp.convertedLeads, emp.assignedLeads),
    taskCompletionRate: pct(emp.completedTasks, emp.assignedTasks),
  }));

  employees.sort((a, b) => {
    if (sortBy === 'name') {
      const cmp = a.name.localeCompare(b.name);
      return sortOrder === 'asc' ? cmp : -cmp;
    }
    const diff = Number(a[sortBy] || 0) - Number(b[sortBy] || 0);
    if (diff !== 0) {
      return sortOrder === 'asc' ? diff : -diff;
    }
    return a.name.localeCompare(b.name);
  });

  const totals = employees.reduce(
    (acc, emp) => {
      if (emp.isActive) acc.totalActiveEmployees += 1;
      acc.totalAssignedLeads += emp.assignedLeads;
      acc.totalConvertedLeads += emp.convertedLeads;
      acc.totalAssignedProjects += emp.assignedProjects;
      acc.completedProjects += emp.completedProjects;
      acc.inProgressProjects += emp.inProgressProjects;
      acc.pendingOrOnHoldProjects += emp.pendingOrOnHoldProjects;
      acc.totalAssignedTasks += emp.assignedTasks;
      acc.completedTasks += emp.completedTasks;
      acc.pendingTasks += emp.pendingTasks;
      acc.overdueTasks += emp.overdueTasks;
      acc.totalProjectBudget += emp.totalProjectBudget;
      acc.totalActivitiesLogged += emp.activitiesLogged;
      return acc;
    },
    {
      totalActiveEmployees: 0,
      totalEmployeesInReport: employees.length,
      totalAssignedLeads: 0,
      totalConvertedLeads: 0,
      leadConversionRate: 0,
      totalAssignedProjects: 0,
      completedProjects: 0,
      inProgressProjects: 0,
      pendingOrOnHoldProjects: 0,
      totalAssignedTasks: 0,
      completedTasks: 0,
      pendingTasks: 0,
      overdueTasks: 0,
      taskCompletionRate: 0,
      totalProjectBudget: 0,
      totalActivitiesLogged: 0,
    }
  );

  totals.leadConversionRate = pct(totals.totalConvertedLeads, totals.totalAssignedLeads);
  totals.taskCompletionRate = pct(totals.completedTasks, totals.totalAssignedTasks);
  totals.totalProjectBudget = round2(totals.totalProjectBudget);

  const selectedEmployeeName =
    employeeId !== null && employees.length === 1 ? employees[0].name : null;

  return {
    filters: {
      datePreset: dateRange.preset,
      dateLabel: dateRange.label,
      fromDate: dateRange.fromDateIso,
      toDate: dateRange.toDateIso,
      employeeId,
      employeeName: selectedEmployeeName,
      leadStatus,
      projectStatus,
      search,
      sortBy,
      sortOrder,
    },
    methodology: {
      metricBasis: 'CURRENT_ASSIGNMENT',
      activityBasis: 'CREATOR_USER_ID',
      note: METRIC_BASIS_NOTE,
    },
    overview: totals,
    unattributedCounts,
    employees,
  };
};

const getEmployeeDetailReport = async (rawEmployeeId, query = {}) => {
  const employeeId = parsePositiveInt(rawEmployeeId, 'employee ID');
  const filters = parseEmployeeReportFilters({ ...query, employeeId });
  const { dateRange, leadStatus, projectStatus } = filters;

  const employee = await prisma.user.findUnique({
    where: { id: employeeId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      phone: true,
      designation: true,
      isActive: true,
      deactivatedAt: true,
      createdAt: true,
    },
  });

  if (!employee || String(employee.role || '').toUpperCase() !== 'EMPLOYEE') {
    throw new AppError('Employee not found.', 404);
  }

  const { leadWhere, projectWhere, taskWhere, activityWhere } = buildScopedRecordWheres(filters);
  const todayUtc = getUtcStartOfToday();

  const [
    leadRows,
    projectRows,
    taskRows,
    activityRows,
    leadsCreatedCount,
    projectsCreatedCount,
    tasksCreatedCount,
  ] = await Promise.all([
    prisma.lead.findMany({
      where: { ...leadWhere, assignedToId: employeeId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        leadName: true,
        companyName: true,
        email: true,
        mobile: true,
        source: true,
        status: true,
        estimatedBudget: true,
        followUpDate: true,
        createdAt: true,
        project: {
          select: { id: true, projectName: true, status: true },
        },
      },
    }),
    prisma.project.findMany({
      where: { ...projectWhere, assignedToId: employeeId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        projectName: true,
        clientName: true,
        companyName: true,
        status: true,
        priority: true,
        budget: true,
        progress: true,
        startDate: true,
        deadline: true,
        createdAt: true,
        tasks: {
          select: { id: true, status: true, dueDate: true },
        },
      },
    }),
    prisma.task.findMany({
      where: { ...taskWhere, project: { ...(taskWhere.project || {}), assignedToId: employeeId } },
      select: {
        id: true,
        status: true,
        dueDate: true,
        createdAt: true,
      },
    }),
    prisma.leadActivity.findMany({
      where: { ...activityWhere, userId: employeeId },
      select: {
        id: true,
        type: true,
        activityDate: true,
      },
    }),
    prisma.lead.count({
      where: {
        createdById: employeeId,
        ...(dateRange.prismaRange ? { createdAt: dateRange.prismaRange } : {}),
        ...(leadStatus ? { status: leadStatus } : {}),
      },
    }),
    prisma.project.count({
      where: {
        createdById: employeeId,
        ...(dateRange.prismaRange ? { createdAt: dateRange.prismaRange } : {}),
        ...(projectStatus ? { status: projectStatus } : {}),
      },
    }),
    prisma.task.count({
      where: {
        createdById: employeeId,
        ...(dateRange.prismaRange ? { createdAt: dateRange.prismaRange } : {}),
        ...(projectStatus ? { project: { status: projectStatus } } : {}),
      },
    }),
  ]);

  const leadStatusBuckets = new Map(
    LEAD_STATUSES.map((s) => [s, { label: s, count: 0, budgetTotal: 0 }])
  );
  const leadSourceBuckets = new Map(
    LEAD_SOURCES.map((s) => [s, { label: s, count: 0, convertedCount: 0, budgetTotal: 0 }])
  );
  const projectStatusBuckets = new Map(
    PROJECT_STATUSES.map((s) => [s, { label: s, count: 0, budgetTotal: 0 }])
  );
  const projectPriorityBuckets = new Map(
    PROJECT_PRIORITIES.map((p) => [p, { label: p, count: 0, budgetTotal: 0 }])
  );
  const activityTypeBuckets = new Map(
    ACTIVITY_TYPES.map((t) => [t, { label: t, count: 0 }])
  );
  const dateTrendMap = new Map();

  const touchTrendDate = (dateKey) => {
    if (!dateKey) return null;
    if (!dateTrendMap.has(dateKey)) {
      dateTrendMap.set(dateKey, {
        date: dateKey,
        leadsAssigned: 0,
        leadsConverted: 0,
        projectsAssigned: 0,
        projectBudgetTotal: 0,
        tasksCreated: 0,
        activitiesLogged: 0,
      });
    }
    return dateTrendMap.get(dateKey);
  };

  let convertedLeads = 0;
  let lostLeads = 0;
  let activePipelineLeads = 0;
  let totalLeadBudget = 0;
  let convertedLeadBudget = 0;
  let totalLeadsWithFollowUp = 0;
  let leadsWithoutFollowUp = 0;
  let upcomingFollowUps = 0;
  let overdueFollowUps = 0;

  const formattedLeads = leadRows.map((lead) => {
    const budget = toNumberOrNull(lead.estimatedBudget);
    if (budget !== null) {
      totalLeadBudget += budget;
      if (lead.status === 'Converted') convertedLeadBudget += budget;
    }

    if (lead.status === 'Converted') convertedLeads += 1;
    else if (lead.status === 'Lost') lostLeads += 1;
    else activePipelineLeads += 1;

    if (lead.followUpDate) {
      totalLeadsWithFollowUp += 1;
      if (lead.status !== 'Converted' && lead.status !== 'Lost') {
        if (new Date(lead.followUpDate) < todayUtc) overdueFollowUps += 1;
        else upcomingFollowUps += 1;
      }
    } else {
      leadsWithoutFollowUp += 1;
    }

    const sBucket = leadStatusBuckets.get(lead.status);
    if (sBucket) {
      sBucket.count += 1;
      sBucket.budgetTotal += budget || 0;
    }
    const srcBucket = leadSourceBuckets.get(lead.source);
    if (srcBucket) {
      srcBucket.count += 1;
      if (lead.status === 'Converted') srcBucket.convertedCount += 1;
      srcBucket.budgetTotal += budget || 0;
    }

    const trend = touchTrendDate(formatDateKey(lead.createdAt));
    if (trend) {
      trend.leadsAssigned += 1;
      if (lead.status === 'Converted') trend.leadsConverted += 1;
    }

    return {
      id: lead.id,
      leadCode: `LD-${String(lead.id).padStart(4, '0')}`,
      leadName: lead.leadName,
      companyName: lead.companyName || null,
      email: lead.email,
      mobile: lead.mobile,
      source: lead.source,
      status: lead.status,
      estimatedBudget: budget,
      followUpDate: lead.followUpDate,
      linkedProject: lead.project ? lead.project.projectName : null,
      createdAt: lead.createdAt,
    };
  });

  let completedProjects = 0;
  let inProgressProjects = 0;
  let pendingOrOnHoldProjects = 0;
  let cancelledProjects = 0;
  let totalProjectBudget = 0;
  let completedProjectBudget = 0;
  let activeProjectBudget = 0;

  const formattedProjects = projectRows.map((project) => {
    const budget = toNumberOrNull(project.budget);
    const taskSummary = computeTaskSummary(project.tasks || []);

    if (budget !== null) {
      totalProjectBudget += budget;
      if (project.status === 'Completed') completedProjectBudget += budget;
      else if (project.status !== 'Cancelled') activeProjectBudget += budget;
    }

    if (project.status === 'Completed') completedProjects += 1;
    else if (project.status === 'In Progress') inProgressProjects += 1;
    else if (project.status === 'Planning' || project.status === 'On Hold') {
      pendingOrOnHoldProjects += 1;
    } else if (project.status === 'Cancelled') cancelledProjects += 1;

    const sBucket = projectStatusBuckets.get(project.status);
    if (sBucket) {
      sBucket.count += 1;
      sBucket.budgetTotal += budget || 0;
    }
    const pBucket = projectPriorityBuckets.get(project.priority);
    if (pBucket) {
      pBucket.count += 1;
      pBucket.budgetTotal += budget || 0;
    }

    const trend = touchTrendDate(formatDateKey(project.createdAt));
    if (trend) {
      trend.projectsAssigned += 1;
      trend.projectBudgetTotal += budget || 0;
    }

    return {
      id: project.id,
      projectCode: `PRJ-${String(project.id).padStart(4, '0')}`,
      projectName: project.projectName,
      clientName: project.clientName,
      status: project.status,
      priority: project.priority,
      budget,
      progress: project.progress ?? 0,
      taskCompletionPercent: taskSummary.completionPercent,
      startDate: project.startDate,
      deadline: project.deadline,
      createdAt: project.createdAt,
    };
  });

  const taskSummary = computeTaskSummary(taskRows);
  for (const task of taskRows) {
    const trend = touchTrendDate(formatDateKey(task.createdAt));
    if (trend) trend.tasksCreated += 1;
  }

  for (const activity of activityRows) {
    const tBucket = activityTypeBuckets.get(activity.type);
    if (tBucket) tBucket.count += 1;
    const trend = touchTrendDate(formatDateKey(activity.activityDate));
    if (trend) trend.activitiesLogged += 1;
  }

  const assignedLeads = formattedLeads.length;
  const assignedProjects = formattedProjects.length;

  return {
    filters: {
      datePreset: dateRange.preset,
      dateLabel: dateRange.label,
      fromDate: dateRange.fromDateIso,
      toDate: dateRange.toDateIso,
      employeeId,
      leadStatus,
      projectStatus,
    },
    methodology: {
      metricBasis: 'CURRENT_ASSIGNMENT',
      activityBasis: 'CREATOR_USER_ID',
      note: METRIC_BASIS_NOTE,
    },
    employee: {
      id: employee.id,
      employeeCode: formatEmployeeCode(employee.id),
      name: employee.name,
      email: employee.email,
      phone: employee.phone || null,
      designation: employee.designation || null,
      isActive: employee.isActive,
      deactivatedAt: employee.deactivatedAt || null,
      createdAt: employee.createdAt,
    },
    summary: {
      assignedLeads,
      convertedLeads,
      lostLeads,
      activePipelineLeads,
      conversionRate: pct(convertedLeads, assignedLeads),
      totalLeadBudget: round2(totalLeadBudget),
      convertedLeadBudget: round2(convertedLeadBudget),
      assignedProjects,
      completedProjects,
      inProgressProjects,
      pendingOrOnHoldProjects,
      cancelledProjects,
      totalProjectBudget: round2(totalProjectBudget),
      completedProjectBudget: round2(completedProjectBudget),
      activeProjectBudget: round2(activeProjectBudget),
      assignedTasks: taskSummary.totalTasks,
      completedTasks: taskSummary.completedTasks,
      pendingTasks: taskSummary.pendingTasks,
      overdueTasks: taskSummary.overdueTasks,
      taskCompletionRate: taskSummary.completionPercent,
      activitiesLogged: activityRows.length,
      leadsCreatedByEmployee: leadsCreatedCount,
      projectsCreatedByEmployee: projectsCreatedCount,
      tasksCreatedByEmployee: tasksCreatedCount,
    },
    leadBreakdown: {
      byStatus: Array.from(leadStatusBuckets.values()).map((item) => ({
        ...item,
        budgetTotal: round2(item.budgetTotal),
        percentage: pct(item.count, assignedLeads),
      })),
      bySource: Array.from(leadSourceBuckets.values()).map((item) => ({
        ...item,
        budgetTotal: round2(item.budgetTotal),
        percentage: pct(item.count, assignedLeads),
      })),
    },
    projectBreakdown: {
      byStatus: Array.from(projectStatusBuckets.values()).map((item) => ({
        ...item,
        budgetTotal: round2(item.budgetTotal),
        percentage: pct(item.count, assignedProjects),
      })),
      byPriority: Array.from(projectPriorityBuckets.values()).map((item) => ({
        ...item,
        budgetTotal: round2(item.budgetTotal),
        percentage: pct(item.count, assignedProjects),
      })),
    },
    followUpStats: {
      totalLeadsWithFollowUp,
      leadsWithoutFollowUp,
      upcomingFollowUps,
      overdueFollowUps,
    },
    activitySummary: {
      totalActivitiesLogged: activityRows.length,
      byType: Array.from(activityTypeBuckets.values()),
    },
    dateTrends: Array.from(dateTrendMap.values())
      .map((item) => ({ ...item, projectBudgetTotal: round2(item.projectBudgetTotal) }))
      .sort((a, b) => b.date.localeCompare(a.date)),
    leads: formattedLeads,
    projects: formattedProjects,
  };
};

module.exports = {
  getEmployeePerformanceOverview,
  getEmployeeDetailReport,
};
