import { ArrowLeft, Calendar, Eye, Info, Mail, Phone, ShieldCheck } from 'lucide-react';
import StatusBadge from '../common/StatusBadge';
import PriorityBadge from '../common/PriorityBadge';
import { formatCurrency, formatDate } from '../../utils/formatters';

function MetricCard({ label, value, subtext }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-1.5 text-xl font-semibold text-slate-900">{value}</p>
      {subtext && <p className="mt-1 text-xs text-slate-500">{subtext}</p>}
    </div>
  );
}

export default function EmployeePerformanceView({
  reportData,
  selectedEmployeeId,
  onSelectEmployee,
  onBackToOverview,
}) {
  if (!reportData) return null;

  // Individual Employee Detail View
  if (selectedEmployeeId && reportData.employee) {
    const {
      employee,
      summary = {},
      leadBreakdown = {},
      projectBreakdown = {},
      followUpStats = {},
      activitySummary = {},
      dateTrends = [],
      leads = [],
      projects = [],
      methodology = {},
    } = reportData;

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToOverview}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to All Employees</span>
          </button>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
              employee.isActive
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-amber-200 bg-amber-50 text-amber-800'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            {employee.isActive ? 'Active Employee' : 'Deactivated Employee'}
          </span>
        </div>

        {/* Employee Profile Summary */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-mono font-semibold text-slate-700">
                  {employee.employeeCode}
                </span>
                <h3 className="text-lg font-semibold text-slate-900">{employee.name}</h3>
                {employee.designation && (
                  <span className="rounded-md bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                    {employee.designation}
                  </span>
                )}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-slate-400" />
                  {employee.email}
                </span>
                {employee.phone && (
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-slate-400" />
                    {employee.phone}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  Joined {formatDate(employee.createdAt)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {methodology.note && (
          <div className="flex items-start gap-2.5 rounded-lg border border-sky-200 bg-sky-50/70 px-4 py-3 text-xs text-sky-900">
            <Info className="h-4 w-4 shrink-0 text-sky-600 mt-0.5" />
            <p>{methodology.note}</p>
          </div>
        )}

        {/* Employee KPI Summary */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard
            label="Assigned Leads"
            value={summary.assignedLeads ?? 0}
            subtext={`${summary.convertedLeads ?? 0} Converted (${summary.conversionRate ?? 0}%) · ${summary.lostLeads ?? 0} Lost`}
          />
          <MetricCard
            label="Assigned Projects"
            value={summary.assignedProjects ?? 0}
            subtext={`${summary.completedProjects ?? 0} Completed · ${summary.inProgressProjects ?? 0} In Progress · ${summary.pendingOrOnHoldProjects ?? 0} Pending/Hold`}
          />
          <MetricCard
            label="Assigned Project Budget"
            value={formatCurrency(summary.totalProjectBudget ?? 0)}
            subtext={`Completed: ${formatCurrency(summary.completedProjectBudget ?? 0)}`}
          />
          <MetricCard
            label="Tasks (Project Scope)"
            value={`${summary.completedTasks ?? 0}/${summary.assignedTasks ?? 0} (${summary.taskCompletionRate ?? 0}%)`}
            subtext={`${summary.pendingTasks ?? 0} Pending · ${summary.overdueTasks ?? 0} Overdue`}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <MetricCard
            label="Activities Logged (Creator)"
            value={summary.activitiesLogged ?? 0}
            subtext="Attributed via LeadActivity.userId"
          />
          <MetricCard
            label="Follow-ups Scheduled"
            value={followUpStats.totalLeadsWithFollowUp ?? 0}
            subtext={`${followUpStats.upcomingFollowUps ?? 0} Upcoming · ${followUpStats.overdueFollowUps ?? 0} Overdue (${followUpStats.leadsWithoutFollowUp ?? 0} without date)`}
          />
          <MetricCard
            label="Records Created (Audit)"
            value={`${summary.leadsCreatedByEmployee ?? 0} Leads · ${summary.projectsCreatedByEmployee ?? 0} Projects`}
            subtext={`${summary.tasksCreatedByEmployee ?? 0} Tasks created via createdById`}
          />
        </div>

        {/* Status Breakdowns */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h4 className="text-sm font-semibold text-slate-900 mb-3">Assigned Leads by Status</h4>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-xs">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2 text-left">Status</th>
                    <th className="px-3 py-2 text-right">Count</th>
                    <th className="px-3 py-2 text-right">Share</th>
                    <th className="px-3 py-2 text-right">Est. Budget (INR)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(leadBreakdown.byStatus || []).map((row) => (
                    <tr key={row.label}>
                      <td className="px-3 py-2 font-medium text-slate-800">{row.label}</td>
                      <td className="px-3 py-2 text-right">{row.count}</td>
                      <td className="px-3 py-2 text-right">{row.percentage}%</td>
                      <td className="px-3 py-2 text-right">{formatCurrency(row.budgetTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h4 className="text-sm font-semibold text-slate-900 mb-3">Assigned Projects by Status</h4>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-xs">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2 text-left">Status</th>
                    <th className="px-3 py-2 text-right">Count</th>
                    <th className="px-3 py-2 text-right">Share</th>
                    <th className="px-3 py-2 text-right">Budget (INR)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(projectBreakdown.byStatus || []).map((row) => (
                    <tr key={row.label}>
                      <td className="px-3 py-2 font-medium text-slate-800">{row.label}</td>
                      <td className="px-3 py-2 text-right">{row.count}</td>
                      <td className="px-3 py-2 text-right">{row.percentage}%</td>
                      <td className="px-3 py-2 text-right">{formatCurrency(row.budgetTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Activities & Date-wise Trends */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h4 className="text-sm font-semibold text-slate-900 mb-3">
              Activities by Type ({activitySummary.totalActivitiesLogged ?? 0})
            </h4>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-xs">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2 text-left">Activity Type</th>
                    <th className="px-3 py-2 text-right">Logged Count</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(activitySummary.byType || []).map((row) => (
                    <tr key={row.label}>
                      <td className="px-3 py-2 font-medium text-slate-800">{row.label}</td>
                      <td className="px-3 py-2 text-right">{row.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-2">
            <h4 className="text-sm font-semibold text-slate-900 mb-3">
              Date-wise Performance Trends ({dateTrends.length})
            </h4>
            {dateTrends.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                No timestamped records available in the selected range.
              </p>
            ) : (
              <div className="overflow-x-auto max-h-72">
                <table className="min-w-full divide-y divide-slate-200 text-xs">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2 text-left">Date (UTC)</th>
                      <th className="px-3 py-2 text-right">Leads</th>
                      <th className="px-3 py-2 text-right">Conv.</th>
                      <th className="px-3 py-2 text-right">Projects</th>
                      <th className="px-3 py-2 text-right">Budget (INR)</th>
                      <th className="px-3 py-2 text-right">Tasks</th>
                      <th className="px-3 py-2 text-right">Activities</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dateTrends.map((row) => (
                      <tr key={row.date}>
                        <td className="px-3 py-2 font-medium text-slate-800">{row.date}</td>
                        <td className="px-3 py-2 text-right">{row.leadsAssigned}</td>
                        <td className="px-3 py-2 text-right">{row.leadsConverted}</td>
                        <td className="px-3 py-2 text-right">{row.projectsAssigned}</td>
                        <td className="px-3 py-2 text-right">{formatCurrency(row.projectBudgetTotal)}</td>
                        <td className="px-3 py-2 text-right">{row.tasksCreated}</td>
                        <td className="px-3 py-2 text-right">{row.activitiesLogged}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Assigned Leads Table */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h4 className="text-sm font-semibold text-slate-900 mb-3">
            Assigned Leads ({leads.length})
          </h4>
          {leads.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              No assigned leads match the selected filters.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-xs">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2 text-left">Code</th>
                    <th className="px-3 py-2 text-left">Lead Name</th>
                    <th className="px-3 py-2 text-left">Source</th>
                    <th className="px-3 py-2 text-left">Status</th>
                    <th className="px-3 py-2 text-right">Budget (INR)</th>
                    <th className="px-3 py-2 text-left">Follow-up</th>
                    <th className="px-3 py-2 text-left">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {leads.map((lead) => (
                    <tr key={lead.id}>
                      <td className="px-3 py-2 font-mono text-slate-500">{lead.leadCode}</td>
                      <td className="px-3 py-2 font-medium text-slate-900">{lead.leadName}</td>
                      <td className="px-3 py-2 text-slate-600">{lead.source}</td>
                      <td className="px-3 py-2">
                        <StatusBadge status={lead.status} />
                      </td>
                      <td className="px-3 py-2 text-right font-medium">
                        {formatCurrency(lead.estimatedBudget)}
                      </td>
                      <td className="px-3 py-2">{formatDate(lead.followUpDate)}</td>
                      <td className="px-3 py-2">{formatDate(lead.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Assigned Projects Table */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h4 className="text-sm font-semibold text-slate-900 mb-3">
            Assigned Projects ({projects.length})
          </h4>
          {projects.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              No assigned projects match the selected filters.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-xs">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2 text-left">Code</th>
                    <th className="px-3 py-2 text-left">Project Name</th>
                    <th className="px-3 py-2 text-left">Client</th>
                    <th className="px-3 py-2 text-left">Status</th>
                    <th className="px-3 py-2 text-left">Priority</th>
                    <th className="px-3 py-2 text-right">Budget (INR)</th>
                    <th className="px-3 py-2 text-right">Task Completion</th>
                    <th className="px-3 py-2 text-left">Deadline</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {projects.map((proj) => (
                    <tr key={proj.id}>
                      <td className="px-3 py-2 font-mono text-slate-500">{proj.projectCode}</td>
                      <td className="px-3 py-2 font-medium text-slate-900">{proj.projectName}</td>
                      <td className="px-3 py-2 text-slate-600">{proj.clientName}</td>
                      <td className="px-3 py-2">
                        <StatusBadge status={proj.status} />
                      </td>
                      <td className="px-3 py-2">
                        <PriorityBadge priority={proj.priority} />
                      </td>
                      <td className="px-3 py-2 text-right font-medium">
                        {formatCurrency(proj.budget)}
                      </td>
                      <td className="px-3 py-2 text-right">{proj.taskCompletionPercent}%</td>
                      <td className="px-3 py-2">{formatDate(proj.deadline)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Company-wide Employee Performance Overview
  const overview = reportData.overview || {};
  const unattributed = reportData.unattributedCounts || {};
  const employees = reportData.employees || [];
  const methodology = reportData.methodology || {};

  return (
    <div className="space-y-6">
      {methodology.note && (
        <div className="flex items-start gap-2.5 rounded-lg border border-sky-200 bg-sky-50/70 px-4 py-3 text-xs text-sky-900">
          <Info className="h-4 w-4 shrink-0 text-sky-600 mt-0.5" />
          <div className="space-y-1">
            <p>{methodology.note}</p>
            {(unattributed.leadsWithoutAssignee > 0 ||
              unattributed.projectsWithoutAssignee > 0 ||
              unattributed.tasksWithoutProjectAssignee > 0 ||
              unattributed.activitiesWithoutCreator > 0) && (
              <p className="text-sky-800">
                <strong>Unattributed / Historical Records:</strong>{' '}
                {unattributed.leadsWithoutAssignee || 0} unassigned lead(s),{' '}
                {unattributed.projectsWithoutAssignee || 0} unassigned project(s),{' '}
                {unattributed.tasksWithoutProjectAssignee || 0} task(s) in unassigned projects,{' '}
                {unattributed.activitiesWithoutCreator || 0} activity log(s) without creator ID.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Company-wide Overview KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Total Active Employees"
          value={overview.totalActiveEmployees ?? 0}
          subtext={`${overview.totalEmployeesInReport ?? 0} employee account(s) in table`}
        />
        <MetricCard
          label="Assigned Leads & Conversion"
          value={`${overview.totalAssignedLeads ?? 0} (${overview.leadConversionRate ?? 0}%)`}
          subtext={`${overview.totalConvertedLeads ?? 0} converted leads`}
        />
        <MetricCard
          label="Assigned Projects"
          value={overview.totalAssignedProjects ?? 0}
          subtext={`${overview.completedProjects ?? 0} Completed · ${overview.inProgressProjects ?? 0} In Progress · ${overview.pendingOrOnHoldProjects ?? 0} Pending/Hold`}
        />
        <MetricCard
          label="Assigned Tasks & Completion"
          value={`${overview.completedTasks ?? 0}/${overview.totalAssignedTasks ?? 0} (${overview.taskCompletionRate ?? 0}%)`}
          subtext={`${overview.pendingTasks ?? 0} pending task(s)`}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricCard
          label="Assigned Project Budget (INR)"
          value={formatCurrency(overview.totalProjectBudget ?? 0)}
          subtext="Total budget across filtered assigned projects"
        />
        <MetricCard
          label="Project Delivery Breakdown"
          value={`${overview.completedProjects ?? 0} Done · ${overview.inProgressProjects ?? 0} Active`}
          subtext={`${overview.pendingOrOnHoldProjects ?? 0} Planning / On Hold`}
        />
        <MetricCard
          label="Activities Logged (Creator)"
          value={overview.totalActivitiesLogged ?? 0}
          subtext="Attributed to active/inactive employees via userId"
        />
      </div>

      {/* Employee Comparison Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Employee-wise Performance Comparison ({employees.length})
          </h3>
          <span className="text-xs text-slate-500">Click View Details to inspect an employee report</span>
        </div>

        {employees.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">
            No employee accounts match the selected filters.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2.5 text-left">Employee Name</th>
                  <th className="px-3 py-2.5 text-left">Designation</th>
                  <th className="px-3 py-2.5 text-right">Assigned Leads</th>
                  <th className="px-3 py-2.5 text-right">Converted Leads</th>
                  <th className="px-3 py-2.5 text-right">Conversion Rate</th>
                  <th className="px-3 py-2.5 text-right">Assigned Projects</th>
                  <th className="px-3 py-2.5 text-right">Completed Projects</th>
                  <th className="px-3 py-2.5 text-right">In Progress Projects</th>
                  <th className="px-3 py-2.5 text-right">Assigned Tasks</th>
                  <th className="px-3 py-2.5 text-right">Completed Tasks</th>
                  <th className="px-3 py-2.5 text-right">Pending Tasks</th>
                  <th className="px-3 py-2.5 text-right">Task Completion Rate</th>
                  <th className="px-3 py-2.5 text-right">Project Budget (INR)</th>
                  <th className="px-3 py-2.5 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {employees.map((emp) => (
                  <tr key={emp.id} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <div className="font-medium text-slate-900">{emp.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {emp.employeeCode} · {emp.email}
                        {!emp.isActive && (
                          <span className="ml-1.5 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 border border-amber-200">
                            Inactive
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">
                      {emp.designation || '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{emp.assignedLeads}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-emerald-700 font-medium">
                      {emp.convertedLeads}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums font-medium">
                      {emp.conversionRate}%
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{emp.assignedProjects}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-emerald-700 font-medium">
                      {emp.completedProjects}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-indigo-700">
                      {emp.inProgressProjects}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{emp.assignedTasks}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-emerald-700">
                      {emp.completedTasks}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-amber-700">
                      {emp.pendingTasks}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums font-medium">
                      {emp.taskCompletionRate}%
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums font-medium">
                      {formatCurrency(emp.totalProjectBudget)}
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onSelectEmployee(String(emp.id))}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>View</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
