import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  Clock,
  IndianRupee,
  FolderKanban,
  RefreshCw,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
  UserX,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import dashboardService from '../../services/dashboardService';
import AlertBanner from '../../components/common/AlertBanner';
import StatusBadge from '../../components/common/StatusBadge';
import PriorityBadge from '../../components/common/PriorityBadge';
import ProgressBar from '../../components/common/ProgressBar';
import StatCard from '../../components/dashboard/StatCard';
import DistributionChart from '../../components/dashboard/DistributionChart';
import {
  formatCurrency,
  formatDate,
  formatLeadCode,
  formatProjectCode,
} from '../../utils/formatters';

const LEAD_STATUS_COLORS = {
  New: '#0ea5e9',
  Contacted: '#6366f1',
  'Follow-up': '#f59e0b',
  Converted: '#10b981',
  Lost: '#f43f5e',
};

const PROJECT_STATUS_COLORS = {
  Planning: '#64748b',
  'In Progress': '#6366f1',
  'On Hold': '#f59e0b',
  Completed: '#10b981',
  Cancelled: '#f43f5e',
};

const PRIORITY_COLORS = {
  Low: '#64748b',
  Medium: '#0ea5e9',
  High: '#f59e0b',
  Urgent: '#f43f5e',
};

function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 9 }).map((_, idx) => (
          <div key={idx} className="h-28 rounded-xl border border-slate-200 bg-white p-5">
            <div className="h-3 w-24 rounded bg-slate-200" />
            <div className="mt-4 h-7 w-16 rounded bg-slate-200" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="h-64 rounded-xl border border-slate-200 bg-white p-5" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="h-60 rounded-xl border border-slate-200 bg-white p-5" />
        ))}
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { isAdmin } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError('');

    try {
      const result = await dashboardService.fetchDashboardOverview();
      setData(result);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load dashboard analytics.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard(false);
  }, [loadDashboard]);

  const kpis = data?.stats?.kpis || {};
  const charts = data?.stats?.charts || {};
  const recentLeads = data?.recentLeads || [];
  const recentProjects = data?.recentProjects || [];
  const upcomingFollowups = data?.upcomingFollowups || [];
  const upcomingDeadlines = data?.upcomingDeadlines || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Business Overview</h2>
          <p className="mt-1 text-sm text-slate-500">
            {isAdmin
              ? 'Live metrics for business leads, active client projects, follow-ups, and deadlines.'
              : 'Live metrics for your assigned leads, active projects, follow-ups, and deadlines.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isAdmin && (
            <>
              <Link
                to="/reports?tab=employees"
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <Users className="h-4 w-4 text-indigo-600" />
                <span>Employee Performance</span>
              </Link>
              <Link
                to="/reports"
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <BarChart3 className="h-4 w-4 text-indigo-600" />
                <span>Reports &amp; Exports</span>
              </Link>
            </>
          )}
          <button
            type="button"
            onClick={() => loadDashboard(true)}
            disabled={loading || refreshing}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {error && (
        <AlertBanner
          type="error"
          message={error}
          onClose={() => setError('')}
        />
      )}

      {loading && !data ? (
        <DashboardSkeleton />
      ) : (
        <>
          {/* KPI Cards */}
          <section aria-label="Key Performance Indicators" className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                title="Total Leads"
                value={kpis.totalLeads ?? 0}
                icon={Users}
                tone="slate"
              />
              <StatCard
                title="New Leads"
                value={kpis.newLeads ?? 0}
                icon={UserPlus}
                tone="sky"
              />
              <StatCard
                title="Converted Leads"
                value={kpis.convertedLeads ?? 0}
                icon={UserCheck}
                tone="emerald"
              />
              <StatCard
                title="Lost Leads"
                value={kpis.lostLeads ?? 0}
                icon={UserX}
                tone="rose"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <StatCard
                title="Total Projects"
                value={kpis.totalProjects ?? 0}
                icon={FolderKanban}
                tone="slate"
              />
              <StatCard
                title="Planning Projects"
                value={kpis.planningProjects ?? 0}
                icon={Sparkles}
                tone="amber"
              />
              <StatCard
                title="In Progress Projects"
                value={kpis.inProgressProjects ?? 0}
                icon={Clock}
                tone="indigo"
              />
              <StatCard
                title="Completed Projects"
                value={kpis.completedProjects ?? 0}
                icon={CheckCircle2}
                tone="emerald"
              />
              <StatCard
                title="Total Project Budget"
                value={formatCurrency(kpis.totalProjectBudget ?? 0)}
                icon={IndianRupee}
                tone="emerald"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Link to="/tasks" className="block transition-transform hover:-translate-y-0.5">
                <StatCard
                  title="Pending Tasks"
                  value={kpis.pendingTasks ?? 0}
                  icon={CheckSquare}
                  tone="indigo"
                  subtitle="To Do, In Progress & Review"
                />
              </Link>
              <Link to="/tasks" className="block transition-transform hover:-translate-y-0.5">
                <StatCard
                  title="Completed Tasks"
                  value={kpis.completedTasks ?? 0}
                  icon={CheckCircle2}
                  tone="emerald"
                  subtitle={`Out of ${kpis.totalTasks ?? 0} total tasks`}
                />
              </Link>
              <Link
                to="/tasks?schedule=overdue"
                className="block transition-transform hover:-translate-y-0.5"
              >
                <StatCard
                  title="Overdue Tasks"
                  value={kpis.overdueTasks ?? 0}
                  icon={AlertTriangle}
                  tone="rose"
                  subtitle="Past due & not completed"
                />
              </Link>
            </div>
          </section>

          {/* Charts Grid */}
          <section aria-label="Analytics Charts" className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <DistributionChart
              title="Leads by Status"
              subtitle="Current pipeline distribution across lead stages"
              items={charts.leadsByStatus || []}
              variant="donut"
              colorMap={LEAD_STATUS_COLORS}
            />
            <DistributionChart
              title="Leads by Source"
              subtitle="Acquisition channels generating business inquiries"
              items={charts.leadsBySource || []}
              variant="bar"
            />
            <DistributionChart
              title="Projects by Status"
              subtitle="Delivery status breakdown across all projects"
              items={charts.projectsByStatus || []}
              variant="donut"
              colorMap={PROJECT_STATUS_COLORS}
            />
            <DistributionChart
              title="Project Priority Distribution"
              subtitle="Workload distribution across urgency levels"
              items={charts.projectsByPriority || []}
              variant="bar"
              colorMap={PRIORITY_COLORS}
            />
          </section>

          {/* Recent & Upcoming Sections */}
          <section aria-label="Recent Activity and Upcoming Dates" className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Recent Leads */}
            <div className="rounded-xl border border-slate-200 bg-white shadow-xs flex flex-col">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <h3 className="text-sm font-semibold text-slate-900">Recent Leads</h3>
                <Link
                  to="/leads"
                  className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
                >
                  <span>View all</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              {recentLeads.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-400">
                  No leads recorded yet.
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {recentLeads.map((lead) => (
                    <li key={lead.id}>
                      <Link
                        to={`/leads/${lead.id}`}
                        className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/70 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono text-slate-400">
                              {formatLeadCode(lead.id)}
                            </span>
                            <p className="truncate text-sm font-medium text-slate-900">
                              {lead.leadName}
                            </p>
                          </div>
                          <p className="truncate text-xs text-slate-500 mt-0.5">
                            {lead.companyName || lead.interestedService}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <StatusBadge status={lead.status} />
                          <span className="hidden sm:inline text-xs text-slate-400">
                            {formatDate(lead.createdAt)}
                          </span>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Recent Projects */}
            <div className="rounded-xl border border-slate-200 bg-white shadow-xs flex flex-col">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <h3 className="text-sm font-semibold text-slate-900">Recent Projects</h3>
                <Link
                  to="/projects"
                  className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
                >
                  <span>View all</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              {recentProjects.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-400">
                  No projects created yet.
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {recentProjects.map((project) => (
                    <li key={project.id}>
                      <Link
                        to={`/projects/${project.id}`}
                        className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-slate-50/70 transition-colors"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono text-slate-400">
                              {formatProjectCode(project.id)}
                            </span>
                            <p className="truncate text-sm font-medium text-slate-900">
                              {project.projectName}
                            </p>
                          </div>
                          <p className="truncate text-xs text-slate-500 mt-0.5">
                            {project.clientName}
                            {project.companyName ? ` · ${project.companyName}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <StatusBadge status={project.status} />
                          <div className="hidden sm:block w-28">
                            <ProgressBar value={project.progress} />
                          </div>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Upcoming Lead Follow-ups */}
            <div className="rounded-xl border border-slate-200 bg-white shadow-xs flex flex-col">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <div className="flex items-center gap-2">
                  <CalendarClock className="h-4 w-4 text-amber-600" />
                  <h3 className="text-sm font-semibold text-slate-900">
                    Upcoming Lead Follow-ups
                  </h3>
                </div>
                <Link
                  to="/leads"
                  className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
                >
                  <span>All leads</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              {upcomingFollowups.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-400">
                  No upcoming follow-ups scheduled.
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {upcomingFollowups.map((lead) => (
                    <li key={lead.id}>
                      <Link
                        to={`/leads/${lead.id}`}
                        className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/70 transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">
                            {lead.leadName}
                          </p>
                          <p className="truncate text-xs text-slate-500 mt-0.5">
                            {lead.interestedService} · {lead.mobile}
                          </p>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0">
                          <StatusBadge status={lead.status} />
                          <span className="rounded-md bg-amber-50 px-2 py-1 text-xs font-medium text-amber-800 border border-amber-200">
                            {formatDate(lead.followUpDate)}
                          </span>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Upcoming Project Deadlines */}
            <div className="rounded-xl border border-slate-200 bg-white shadow-xs flex flex-col">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-indigo-600" />
                  <h3 className="text-sm font-semibold text-slate-900">
                    Upcoming Project Deadlines
                  </h3>
                </div>
                <Link
                  to="/projects"
                  className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
                >
                  <span>All projects</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              {upcomingDeadlines.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-400">
                  No upcoming project deadlines.
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {upcomingDeadlines.map((project) => (
                    <li key={project.id}>
                      <Link
                        to={`/projects/${project.id}`}
                        className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/70 transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">
                            {project.projectName}
                          </p>
                          <p className="truncate text-xs text-slate-500 mt-0.5">
                            {project.clientName} · {project.progress}% complete
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <PriorityBadge priority={project.priority} />
                          <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700 border border-slate-200">
                            {formatDate(project.deadline)}
                          </span>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
