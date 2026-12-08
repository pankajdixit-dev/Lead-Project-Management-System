import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarRange,
  Download,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  LayoutDashboard,
  Loader2,
  RotateCcw,
  Search,
  UserCheck,
  Users,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useEmployeeOptions } from '../../hooks/useEmployeeOptions';
import reportService from '../../services/reportService';
import AlertBanner from '../../components/common/AlertBanner';
import EmployeePerformanceView from '../../components/reports/EmployeePerformanceView';
import StatusBadge from '../../components/common/StatusBadge';
import PriorityBadge from '../../components/common/PriorityBadge';
import {
  formatCurrency,
  formatDate,
  LEAD_SOURCES,
  LEAD_STATUSES,
  PROJECT_PRIORITIES,
  PROJECT_STATUSES,
} from '../../utils/formatters';

const REPORT_TABS = [
  { id: 'dashboard', label: 'Dashboard Summary', icon: LayoutDashboard },
  { id: 'leads', label: 'Lead Report', icon: Users },
  { id: 'projects', label: 'Project Report', icon: FolderKanban },
  { id: 'employees', label: 'Employee Performance', icon: UserCheck },
];

const EMPLOYEE_SORT_OPTIONS = [
  { value: 'assignedLeads:desc', label: 'Assigned Leads (High–Low)' },
  { value: 'assignedLeads:asc', label: 'Assigned Leads (Low–High)' },
  { value: 'convertedLeads:desc', label: 'Converted Leads (High–Low)' },
  { value: 'conversionRate:desc', label: 'Conversion Rate (High–Low)' },
  { value: 'assignedProjects:desc', label: 'Assigned Projects (High–Low)' },
  { value: 'completedProjects:desc', label: 'Completed Projects (High–Low)' },
  { value: 'taskCompletionRate:desc', label: 'Task Completion Rate (High–Low)' },
  { value: 'totalProjectBudget:desc', label: 'Project Budget (High–Low)' },
  { value: 'name:asc', label: 'Employee Name (A–Z)' },
];

const DATE_PRESETS = [
  { id: 'all', label: 'All Time' },
  { id: 'today', label: 'Today' },
  { id: 'last_7_days', label: 'Last 7 Days' },
  { id: 'last_30_days', label: 'Last 30 Days' },
  { id: 'this_month', label: 'This Month' },
  { id: 'this_year', label: 'This Year' },
  { id: 'custom', label: 'Custom Range' },
];

const extractBlobError = async (err, fallback) => {
  const data = err?.response?.data;
  if (data instanceof Blob) {
    try {
      const parsed = JSON.parse(await data.text());
      if (parsed?.message) return parsed.message;
    } catch {
      return fallback;
    }
  }
  return err?.response?.data?.message || err?.message || fallback;
};

const triggerDownload = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

function KpiCard({ label, value, subtext }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-1.5 text-xl font-semibold text-slate-900">{value}</p>
      {subtext && <p className="mt-1 text-xs text-slate-500">{subtext}</p>}
    </div>
  );
}

export default function ReportsPage() {
  const { user } = useAuth();
  const { employees: employeeOptions } = useEmployeeOptions();
  const [searchParams, setSearchParams] = useSearchParams();
  const isAdmin = String(user?.role || '').toUpperCase() === 'ADMIN';

  const initialTabParam = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState(
    ['dashboard', 'leads', 'projects', 'employees'].includes(initialTabParam)
      ? initialTabParam
      : 'dashboard'
  );
  const [datePreset, setDatePreset] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  // Lead-specific filters
  const [leadDateField, setLeadDateField] = useState('createdAt');
  const [leadStatus, setLeadStatus] = useState('');
  const [leadSource, setLeadSource] = useState('');
  const [leadSearch, setLeadSearch] = useState('');

  // Project-specific filters
  const [projectDateField, setProjectDateField] = useState('createdAt');
  const [projectStatus, setProjectStatus] = useState('');
  const [projectPriority, setProjectPriority] = useState('');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [projectSearch, setProjectSearch] = useState('');

  // Employee Performance filters & detail drill-down
  const [empFilterId, setEmpFilterId] = useState('');
  const [empSearch, setEmpSearch] = useState('');
  const [empLeadStatus, setEmpLeadStatus] = useState('');
  const [empProjectStatus, setEmpProjectStatus] = useState('');
  const [empSort, setEmpSort] = useState('assignedLeads:desc');
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');

  useEffect(() => {
    const paramTab = searchParams.get('tab');
    if (paramTab && ['dashboard', 'leads', 'projects', 'employees'].includes(paramTab)) {
      setActiveTab(paramTab);
    }
  }, [searchParams]);

  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exportingFormat, setExportingFormat] = useState('');
  const [error, setError] = useState('');

  const customRangeError = useMemo(() => {
    if (datePreset !== 'custom') return '';
    if (!fromDate && !toDate) return 'Select a From Date or To Date for custom filtering.';
    if (fromDate && toDate && fromDate > toDate) {
      return 'From Date cannot be later than To Date.';
    }
    return '';
  }, [datePreset, fromDate, toDate]);

  const queryParams = useMemo(() => {
    const base = {
      datePreset,
      ...(datePreset === 'custom' && fromDate ? { fromDate } : {}),
      ...(datePreset === 'custom' && toDate ? { toDate } : {}),
    };

    if (activeTab === 'leads') {
      return {
        ...base,
        dateField: leadDateField,
        ...(leadStatus ? { status: leadStatus } : {}),
        ...(leadSource ? { source: leadSource } : {}),
        ...(leadSearch.trim() ? { search: leadSearch.trim() } : {}),
      };
    }

    if (activeTab === 'projects') {
      return {
        ...base,
        dateField: projectDateField,
        ...(projectStatus ? { status: projectStatus } : {}),
        ...(projectPriority ? { priority: projectPriority } : {}),
        ...(overdueOnly ? { overdueOnly: 'true' } : {}),
        ...(projectSearch.trim() ? { search: projectSearch.trim() } : {}),
      };
    }

    if (activeTab === 'employees') {
      if (selectedEmployeeId) {
        return {
          ...base,
          ...(empLeadStatus ? { leadStatus: empLeadStatus } : {}),
          ...(empProjectStatus ? { projectStatus: empProjectStatus } : {}),
        };
      }
      const [sortBy, sortOrder] = empSort.split(':');
      return {
        ...base,
        ...(empFilterId ? { employeeId: empFilterId } : {}),
        ...(empSearch.trim() ? { search: empSearch.trim() } : {}),
        ...(empLeadStatus ? { leadStatus: empLeadStatus } : {}),
        ...(empProjectStatus ? { projectStatus: empProjectStatus } : {}),
        sortBy,
        sortOrder,
      };
    }

    return base;
  }, [
    activeTab,
    datePreset,
    fromDate,
    toDate,
    leadDateField,
    leadStatus,
    leadSource,
    leadSearch,
    projectDateField,
    projectStatus,
    projectPriority,
    overdueOnly,
    projectSearch,
    selectedEmployeeId,
    empFilterId,
    empSearch,
    empLeadStatus,
    empProjectStatus,
    empSort,
  ]);

  const loadReport = useCallback(async () => {
    if (!isAdmin) return;
    if (customRangeError) {
      setError(customRangeError);
      return;
    }

    setLoading(true);
    setReportData(null);
    setError('');
    try {
      let res;
      if (activeTab === 'leads') {
        res = await reportService.getLeadReport(queryParams);
      } else if (activeTab === 'projects') {
        res = await reportService.getProjectReport(queryParams);
      } else if (activeTab === 'employees') {
        res = selectedEmployeeId
          ? await reportService.getEmployeeDetailReport(selectedEmployeeId, queryParams)
          : await reportService.getEmployeePerformanceReport(queryParams);
      } else {
        res = await reportService.getDashboardReport(queryParams);
      }
      setReportData(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load report preview.');
    } finally {
      setLoading(false);
    }
  }, [activeTab, customRangeError, isAdmin, queryParams, selectedEmployeeId]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleResetFilters = () => {
    setDatePreset('all');
    setFromDate('');
    setToDate('');
    setLeadDateField('createdAt');
    setLeadStatus('');
    setLeadSource('');
    setLeadSearch('');
    setProjectDateField('createdAt');
    setProjectStatus('');
    setProjectPriority('');
    setOverdueOnly(false);
    setProjectSearch('');
    setEmpFilterId('');
    setEmpSearch('');
    setEmpLeadStatus('');
    setEmpProjectStatus('');
    setEmpSort('assignedLeads:desc');
  };

  const handleExport = async (format) => {
    if (customRangeError) {
      setError(customRangeError);
      return;
    }

    setError('');
    setExportingFormat(format);
    try {
      const exportParams = { ...queryParams, format };
      const dateStamp = new Date().toISOString().slice(0, 10);
      let blob;
      let prefix;

      if (activeTab === 'leads') {
        blob = await reportService.exportLeadReport(exportParams);
        prefix = 'lead-report';
      } else if (activeTab === 'projects') {
        blob = await reportService.exportProjectReport(exportParams);
        prefix = 'project-report';
      } else if (activeTab === 'employees') {
        if (selectedEmployeeId) {
          blob = await reportService.exportEmployeeDetailReport(selectedEmployeeId, exportParams);
          prefix = `employee-${selectedEmployeeId}-report`;
        } else {
          blob = await reportService.exportEmployeePerformanceReport(exportParams);
          prefix = 'employee-performance-report';
        }
      } else {
        blob = await reportService.exportDashboardReport(exportParams);
        prefix = 'dashboard-summary-report';
      }

      triggerDownload(blob, `${prefix}-${dateStamp}.${format}`);
    } catch (err) {
      setError(await extractBlobError(err, `Failed to export ${format.toUpperCase()} report.`));
    } finally {
      setExportingFormat('');
    }
  };

  if (!isAdmin) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
        Admin privileges are required to view and export reports.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Advanced Business Reports</h2>
          <p className="mt-1 text-sm text-slate-500">
            Generate filtered PDF and Excel reports with INR budgets, timelines, and task summaries.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => handleExport('pdf')}
            disabled={loading || Boolean(exportingFormat) || Boolean(customRangeError)}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
          >
            {exportingFormat === 'pdf' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileText className="h-4 w-4" />
            )}
            <span>{exportingFormat === 'pdf' ? 'Generating PDF...' : 'Download PDF'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleExport('xlsx')}
            disabled={loading || Boolean(exportingFormat) || Boolean(customRangeError)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
          >
            {exportingFormat === 'xlsx' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            )}
            <span>{exportingFormat === 'xlsx' ? 'Generating Excel...' : 'Download Excel'}</span>
          </button>
        </div>
      </div>

      {/* Report Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {REPORT_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setSelectedEmployeeId('');
                setSearchParams(tab.id === 'dashboard' ? {} : { tab: tab.id });
              }}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Unified Filter Panel */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <CalendarRange className="h-4 w-4 text-indigo-600" />
            <span>Date Range &amp; Report Filters</span>
          </div>
          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Filters
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {DATE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => setDatePreset(preset.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                datePreset === preset.id
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        {datePreset === 'custom' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 pt-1">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">From Date</label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">To Date</label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
        )}

        {activeTab === 'leads' && (
          <div className="grid grid-cols-1 gap-3 pt-2 border-t border-slate-100 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={leadSearch}
                onChange={(e) => setLeadSearch(e.target.value)}
                placeholder="Search lead, company, email..."
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <select
              value={leadDateField}
              onChange={(e) => setLeadDateField(e.target.value)}
              aria-label="Lead date basis"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
            >
              <option value="createdAt">Filter Date: Created Date</option>
              <option value="followUpDate">Filter Date: Follow-up Date</option>
            </select>

            <select
              value={leadStatus}
              onChange={(e) => setLeadStatus(e.target.value)}
              aria-label="Filter leads by status"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
            >
              <option value="">All Statuses</option>
              {LEAD_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              value={leadSource}
              onChange={(e) => setLeadSource(e.target.value)}
              aria-label="Filter leads by source"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
            >
              <option value="">All Sources</option>
              {LEAD_SOURCES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        )}

        {activeTab === 'projects' && (
          <div className="grid grid-cols-1 gap-3 pt-2 border-t border-slate-100 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={projectSearch}
                onChange={(e) => setProjectSearch(e.target.value)}
                placeholder="Search project, client..."
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <select
              value={projectDateField}
              onChange={(e) => setProjectDateField(e.target.value)}
              aria-label="Project date basis"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
            >
              <option value="createdAt">Filter Date: Created Date</option>
              <option value="startDate">Filter Date: Start Date</option>
              <option value="deadline">Filter Date: Deadline</option>
            </select>

            <select
              value={projectStatus}
              onChange={(e) => setProjectStatus(e.target.value)}
              aria-label="Filter projects by status"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
            >
              <option value="">All Statuses</option>
              {PROJECT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              value={projectPriority}
              onChange={(e) => setProjectPriority(e.target.value)}
              aria-label="Filter projects by priority"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
            >
              <option value="">All Priorities</option>
              {PROJECT_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <label className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={overdueOnly}
                onChange={(e) => setOverdueOnly(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              <span>Overdue Only</span>
            </label>
          </div>
        )}

        {activeTab === 'employees' && (
          <div className="grid grid-cols-1 gap-3 pt-2 border-t border-slate-100 sm:grid-cols-2 lg:grid-cols-5">
            {!selectedEmployeeId && (
              <>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={empSearch}
                    onChange={(e) => setEmpSearch(e.target.value)}
                    placeholder="Search employee name, email..."
                    className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <select
                  value={empFilterId}
                  onChange={(e) => setEmpFilterId(e.target.value)}
                  aria-label="Filter by employee"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
                >
                  <option value="">All Employees</option>
                  {employeeOptions.map((emp) => (
                    <option key={emp.id} value={String(emp.id)}>
                      {emp.name}
                    </option>
                  ))}
                </select>
              </>
            )}

            <select
              value={empLeadStatus}
              onChange={(e) => setEmpLeadStatus(e.target.value)}
              aria-label="Filter by lead status"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
            >
              <option value="">All Lead Statuses</option>
              {LEAD_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              value={empProjectStatus}
              onChange={(e) => setEmpProjectStatus(e.target.value)}
              aria-label="Filter by project status"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
            >
              <option value="">All Project Statuses</option>
              {PROJECT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            {!selectedEmployeeId && (
              <select
                value={empSort}
                onChange={(e) => setEmpSort(e.target.value)}
                aria-label="Sort employee performance"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
              >
                {EMPLOYEE_SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
      </div>

      {error && <AlertBanner type="error" message={error} onClose={() => setError('')} />}

      {loading ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white py-20 text-slate-500">
          <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
          <p className="mt-2 text-sm">Generating live report preview...</p>
        </div>
      ) : reportData ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-100/70 px-4 py-2.5 text-xs text-slate-600">
            <span>
              <strong>Active Range:</strong> {reportData.filters?.dateLabel || 'All Time'}
            </span>
            <span>All matching records are included in PDF and Excel exports.</span>
          </div>

          {/* EMPLOYEE PERFORMANCE VIEW */}
          {activeTab === 'employees' && (
            <EmployeePerformanceView
              reportData={reportData}
              selectedEmployeeId={selectedEmployeeId}
              onSelectEmployee={(empId) => setSelectedEmployeeId(empId)}
              onBackToOverview={() => setSelectedEmployeeId('')}
            />
          )}

          {/* DASHBOARD REPORT VIEW */}
          {activeTab === 'dashboard' && reportData.kpis && (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <KpiCard
                  label="Total Leads"
                  value={reportData.kpis.totalLeads}
                  subtext={`Converted: ${reportData.kpis.convertedLeads} (${reportData.kpis.leadConversionRate}%) · Lost: ${reportData.kpis.lostLeads}`}
                />
                <KpiCard
                  label="Total Lead Budget (INR)"
                  value={formatCurrency(reportData.kpis.totalLeadBudget)}
                  subtext="Estimated pipeline value"
                />
                <KpiCard
                  label="Total Projects"
                  value={reportData.kpis.totalProjects}
                  subtext={`Completed: ${reportData.kpis.completedProjects} · Overdue: ${reportData.kpis.overdueProjects}`}
                />
                <KpiCard
                  label="Total Project Budget (INR)"
                  value={formatCurrency(reportData.kpis.totalProjectBudget)}
                  subtext={`Avg Manual Progress: ${reportData.kpis.averageProjectProgress}% · Tasks: ${reportData.kpis.taskCompletionPercent}%`}
                />
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                  <h3 className="text-sm font-semibold text-slate-900 mb-3">Leads by Status</h3>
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
                        {(reportData.leadBreakdown?.byStatus || []).map((row) => (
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
                  <h3 className="text-sm font-semibold text-slate-900 mb-3">Projects by Status</h3>
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200 text-xs">
                      <thead className="bg-slate-50 text-slate-600">
                        <tr>
                          <th className="px-3 py-2 text-left">Status</th>
                          <th className="px-3 py-2 text-right">Count</th>
                          <th className="px-3 py-2 text-right">Avg Progress</th>
                          <th className="px-3 py-2 text-right">Budget (INR)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(reportData.projectBreakdown?.byStatus || []).map((row) => (
                          <tr key={row.label}>
                            <td className="px-3 py-2 font-medium text-slate-800">{row.label}</td>
                            <td className="px-3 py-2 text-right">{row.count}</td>
                            <td className="px-3 py-2 text-right">{row.avgProgress}%</td>
                            <td className="px-3 py-2 text-right">{formatCurrency(row.budgetTotal)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* LEAD REPORT VIEW */}
          {activeTab === 'leads' && reportData.summary && (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <KpiCard
                  label="Total Leads"
                  value={reportData.summary.totalLeads}
                  subtext={`Active Pipeline: ${reportData.summary.activePipelineLeads}`}
                />
                <KpiCard
                  label="Converted vs Lost"
                  value={`${reportData.summary.convertedLeads} / ${reportData.summary.lostLeads}`}
                  subtext={`Conversion Rate: ${reportData.summary.conversionRate}%`}
                />
                <KpiCard
                  label="Total Estimated Budget"
                  value={formatCurrency(reportData.summary.totalEstimatedBudget)}
                  subtext={`Average: ${formatCurrency(reportData.summary.averageEstimatedBudget)}`}
                />
                <KpiCard
                  label="Converted Lead Budget"
                  value={formatCurrency(reportData.summary.convertedBudgetTotal)}
                  subtext={`Active Pipeline: ${formatCurrency(reportData.summary.pipelineBudgetTotal)}`}
                />
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                  <h3 className="text-sm font-semibold text-slate-900 mb-3">Leads by Status</h3>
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
                        {(reportData.byStatus || []).map((row) => (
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
                  <h3 className="text-sm font-semibold text-slate-900 mb-3">Leads by Source</h3>
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200 text-xs">
                      <thead className="bg-slate-50 text-slate-600">
                        <tr>
                          <th className="px-3 py-2 text-left">Source</th>
                          <th className="px-3 py-2 text-right">Total</th>
                          <th className="px-3 py-2 text-right">Converted</th>
                          <th className="px-3 py-2 text-right">Budget (INR)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(reportData.bySource || []).map((row) => (
                          <tr key={row.label}>
                            <td className="px-3 py-2 font-medium text-slate-800">{row.label}</td>
                            <td className="px-3 py-2 text-right">{row.count}</td>
                            <td className="px-3 py-2 text-right">{row.convertedCount}</td>
                            <td className="px-3 py-2 text-right">{formatCurrency(row.budgetTotal)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                  <h3 className="text-sm font-semibold text-slate-900 mb-3">Creation Date-Wise Summary</h3>
                  {(reportData.creationDateBreakdown || []).length === 0 ? (
                    <p className="text-xs text-slate-500 py-4">No lead creation data in selected range.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-slate-200 text-xs">
                        <thead className="bg-slate-50 text-slate-600">
                          <tr>
                            <th className="px-3 py-2 text-left">Created Date</th>
                            <th className="px-3 py-2 text-right">Leads</th>
                            <th className="px-3 py-2 text-right">Converted</th>
                            <th className="px-3 py-2 text-right">Budget (INR)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {reportData.creationDateBreakdown.map((row) => (
                            <tr key={row.date}>
                              <td className="px-3 py-2 font-medium text-slate-800">{formatDate(row.date)}</td>
                              <td className="px-3 py-2 text-right">{row.count}</td>
                              <td className="px-3 py-2 text-right">{row.convertedCount}</td>
                              <td className="px-3 py-2 text-right">{formatCurrency(row.budgetTotal)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                  <h3 className="text-sm font-semibold text-slate-900 mb-3">Follow-up Date Schedule</h3>
                  {(reportData.followUpDateBreakdown || []).length === 0 ? (
                    <p className="text-xs text-slate-500 py-4">No follow-up dates scheduled for matching leads.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-slate-200 text-xs">
                        <thead className="bg-slate-50 text-slate-600">
                          <tr>
                            <th className="px-3 py-2 text-left">Follow-up Date</th>
                            <th className="px-3 py-2 text-right">Scheduled</th>
                            <th className="px-3 py-2 text-right">Overdue</th>
                            <th className="px-3 py-2 text-right">Upcoming</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {reportData.followUpDateBreakdown.map((row) => (
                            <tr key={row.date}>
                              <td className="px-3 py-2 font-medium text-slate-800">{formatDate(row.date)}</td>
                              <td className="px-3 py-2 text-right">{row.count}</td>
                              <td className="px-3 py-2 text-right text-rose-600 font-medium">{row.overdueCount}</td>
                              <td className="px-3 py-2 text-right text-emerald-600 font-medium">{row.upcomingCount}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                <h3 className="text-sm font-semibold text-slate-900 mb-3">
                  Matching Leads ({(reportData.leads || []).length})
                </h3>
                {(reportData.leads || []).length === 0 ? (
                  <p className="text-sm text-slate-500 py-6 text-center">No leads match the selected filters.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200 text-xs">
                      <thead className="bg-slate-50 text-slate-600">
                        <tr>
                          <th className="px-3 py-2.5 text-left">Code</th>
                          <th className="px-3 py-2.5 text-left">Lead Name</th>
                          <th className="px-3 py-2.5 text-left">Company</th>
                          <th className="px-3 py-2.5 text-left">Source</th>
                          <th className="px-3 py-2.5 text-left">Status</th>
                          <th className="px-3 py-2.5 text-right">Budget (INR)</th>
                          <th className="px-3 py-2.5 text-left">Follow-up</th>
                          <th className="px-3 py-2.5 text-left">Created</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {reportData.leads.map((lead) => (
                          <tr key={lead.id}>
                            <td className="px-3 py-2 font-medium text-slate-500">{lead.leadCode}</td>
                            <td className="px-3 py-2 font-medium text-slate-900">{lead.leadName}</td>
                            <td className="px-3 py-2 text-slate-600">{lead.companyName || '—'}</td>
                            <td className="px-3 py-2">{lead.source}</td>
                            <td className="px-3 py-2"><StatusBadge status={lead.status} /></td>
                            <td className="px-3 py-2 text-right font-medium">{formatCurrency(lead.estimatedBudget)}</td>
                            <td className="px-3 py-2">{formatDate(lead.followUpDate)}</td>
                            <td className="px-3 py-2">{formatDate(lead.createdAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}

          {/* PROJECT REPORT VIEW */}
          {activeTab === 'projects' && reportData.summary && (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <KpiCard
                  label="Total Projects"
                  value={reportData.summary.totalProjects}
                  subtext={`Completed: ${reportData.summary.completedProjects} · Overdue: ${reportData.summary.overdueProjects}`}
                />
                <KpiCard
                  label="Total Project Budget"
                  value={formatCurrency(reportData.summary.totalBudget)}
                  subtext={`Average: ${formatCurrency(reportData.summary.averageBudget)}`}
                />
                <KpiCard
                  label="Manual Project Progress"
                  value={`${reportData.summary.averageProjectProgress}%`}
                  subtext="Average of Project.progress"
                />
                <KpiCard
                  label="Task Completion Summary"
                  value={`${reportData.taskStats?.completionPercent ?? 0}%`}
                  subtext={`${reportData.taskStats?.completedTasks ?? 0}/${reportData.taskStats?.totalTasks ?? 0} done · Overdue: ${reportData.taskStats?.overdueTasks ?? 0}`}
                />
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                  <h3 className="text-sm font-semibold text-slate-900 mb-3">Projects by Status</h3>
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200 text-xs">
                      <thead className="bg-slate-50 text-slate-600">
                        <tr>
                          <th className="px-3 py-2 text-left">Status</th>
                          <th className="px-3 py-2 text-right">Count</th>
                          <th className="px-3 py-2 text-right">Avg Progress</th>
                          <th className="px-3 py-2 text-right">Budget (INR)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(reportData.byStatus || []).map((row) => (
                          <tr key={row.label}>
                            <td className="px-3 py-2 font-medium text-slate-800">{row.label}</td>
                            <td className="px-3 py-2 text-right">{row.count}</td>
                            <td className="px-3 py-2 text-right">{row.avgProgress}%</td>
                            <td className="px-3 py-2 text-right">{formatCurrency(row.budgetTotal)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                  <h3 className="text-sm font-semibold text-slate-900 mb-3">Projects by Priority</h3>
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200 text-xs">
                      <thead className="bg-slate-50 text-slate-600">
                        <tr>
                          <th className="px-3 py-2 text-left">Priority</th>
                          <th className="px-3 py-2 text-right">Count</th>
                          <th className="px-3 py-2 text-right">Overdue</th>
                          <th className="px-3 py-2 text-right">Budget (INR)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(reportData.byPriority || []).map((row) => (
                          <tr key={row.label}>
                            <td className="px-3 py-2 font-medium text-slate-800">{row.label}</td>
                            <td className="px-3 py-2 text-right">{row.count}</td>
                            <td className="px-3 py-2 text-right text-rose-600 font-medium">{row.overdueCount}</td>
                            <td className="px-3 py-2 text-right">{formatCurrency(row.budgetTotal)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {(reportData.overdueProjects || []).length > 0 && (
                <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-5 shadow-xs">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-rose-800 mb-3">
                    <AlertTriangle className="h-4 w-4" />
                    Overdue Projects ({reportData.overdueProjects.length})
                  </h3>
                  <div className="overflow-x-auto rounded-lg border border-rose-200 bg-white">
                    <table className="min-w-full divide-y divide-rose-100 text-xs">
                      <thead className="bg-rose-50 text-rose-800">
                        <tr>
                          <th className="px-3 py-2 text-left">Code</th>
                          <th className="px-3 py-2 text-left">Project</th>
                          <th className="px-3 py-2 text-left">Priority</th>
                          <th className="px-3 py-2 text-right">Project Progress</th>
                          <th className="px-3 py-2 text-right">Task Completion</th>
                          <th className="px-3 py-2 text-left">Deadline</th>
                          <th className="px-3 py-2 text-right">Days Overdue</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-rose-100">
                        {reportData.overdueProjects.map((proj) => (
                          <tr key={proj.id}>
                            <td className="px-3 py-2 font-medium text-slate-500">{proj.projectCode}</td>
                            <td className="px-3 py-2 font-medium text-slate-900">{proj.projectName}</td>
                            <td className="px-3 py-2"><PriorityBadge priority={proj.priority} /></td>
                            <td className="px-3 py-2 text-right">{proj.progress}%</td>
                            <td className="px-3 py-2 text-right">{proj.taskCompletionPercent}%</td>
                            <td className="px-3 py-2">{formatDate(proj.deadline)}</td>
                            <td className="px-3 py-2 text-right font-semibold text-rose-700">{proj.daysOverdue}d</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                <h3 className="text-sm font-semibold text-slate-900 mb-3">
                  Matching Projects ({(reportData.projects || []).length})
                </h3>
                {(reportData.projects || []).length === 0 ? (
                  <p className="text-sm text-slate-500 py-6 text-center">No projects match the selected filters.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200 text-xs">
                      <thead className="bg-slate-50 text-slate-600">
                        <tr>
                          <th className="px-3 py-2.5 text-left">Code</th>
                          <th className="px-3 py-2.5 text-left">Project Name</th>
                          <th className="px-3 py-2.5 text-left">Client</th>
                          <th className="px-3 py-2.5 text-left">Status</th>
                          <th className="px-3 py-2.5 text-left">Priority</th>
                          <th className="px-3 py-2.5 text-right">Budget (INR)</th>
                          <th className="px-3 py-2.5 text-right">Project Progress</th>
                          <th className="px-3 py-2.5 text-right">Task Completion</th>
                          <th className="px-3 py-2.5 text-left">Start Date</th>
                          <th className="px-3 py-2.5 text-left">Deadline</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {reportData.projects.map((proj) => (
                          <tr key={proj.id}>
                            <td className="px-3 py-2 font-medium text-slate-500">{proj.projectCode}</td>
                            <td className="px-3 py-2 font-medium text-slate-900">{proj.projectName}</td>
                            <td className="px-3 py-2 text-slate-600">{proj.clientName}</td>
                            <td className="px-3 py-2"><StatusBadge status={proj.status} /></td>
                            <td className="px-3 py-2"><PriorityBadge priority={proj.priority} /></td>
                            <td className="px-3 py-2 text-right font-medium">{formatCurrency(proj.budget)}</td>
                            <td className="px-3 py-2 text-right">{proj.progress}%</td>
                            <td className="px-3 py-2 text-right">{proj.taskCompletionPercent}%</td>
                            <td className="px-3 py-2">{formatDate(proj.startDate)}</td>
                            <td className="px-3 py-2">{formatDate(proj.deadline)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
