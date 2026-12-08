import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  Clock,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import taskService from '../../services/taskService';
import projectService from '../../services/projectService';
import { useAuth } from '../../hooks/useAuth';
import { useEmployeeOptions } from '../../hooks/useEmployeeOptions';
import { useSettings } from '../../hooks/useSettings';
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  formatCurrency,
  formatDate,
  formatProjectCode,
  formatTaskCode,
  isTaskOverdue,
} from '../../utils/formatters';
import AlertBanner from '../../components/common/AlertBanner';
import ConfirmModal from '../../components/common/ConfirmModal';
import Pagination from '../../components/common/Pagination';
import PriorityBadge from '../../components/common/PriorityBadge';
import StatusBadge from '../../components/common/StatusBadge';
import StatCard from '../../components/dashboard/StatCard';
import TaskModal from '../../components/forms/TaskModal';

export default function TasksListPage() {
  const { isAdmin, hasPermission } = useAuth();
  const { employees } = useEmployeeOptions();
  const canManageTasks = hasPermission('canManageTasks');
  const { settings, settingsLoaded } = useSettings();
  const pageSize = settings?.defaultPageSize || 10;
  const [searchParams, setSearchParams] = useSearchParams();

  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [summary, setSummary] = useState({
    totalTasks: 0,
    pendingTasks: 0,
    completedTasks: 0,
    overdueTasks: 0,
    upcomingTasks: 0,
  });
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
  });

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [scheduleFilter, setScheduleFilter] = useState(searchParams.get('schedule') || 'all');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const [taskToDelete, setTaskToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const paramSchedule = searchParams.get('schedule');
    if (paramSchedule && ['all', 'overdue', 'upcoming'].includes(paramSchedule)) {
      setScheduleFilter(paramSchedule);
    }
  }, [searchParams]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let active = true;
    projectService
      .getProjects({ limit: 100, sortBy: 'projectName', sortOrder: 'asc' })
      .then((res) => {
        if (active) setProjects(res.data?.projects || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const fetchTasks = useCallback(async () => {
    if (!settingsLoaded) return;
    setLoading(true);
    setError('');
    try {
      const response = await taskService.getTasks({
        search: debouncedSearch || undefined,
        projectId: projectFilter || undefined,
        assignedToId: isAdmin && assigneeFilter ? assigneeFilter : undefined,
        status: statusFilter || undefined,
        priority: priorityFilter || undefined,
        schedule: scheduleFilter !== 'all' ? scheduleFilter : undefined,
        sortBy,
        sortOrder,
        page,
        limit: pageSize,
      });
      setTasks(response.data?.tasks || []);
      if (response.data?.summary) {
        setSummary(response.data.summary);
      }
      setPagination(
        response.data?.pagination || { total: 0, page: 1, limit: pageSize, totalPages: 1 }
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load tasks.');
    } finally {
      setLoading(false);
    }
  }, [
    debouncedSearch,
    projectFilter,
    assigneeFilter,
    isAdmin,
    statusFilter,
    priorityFilter,
    scheduleFilter,
    sortBy,
    sortOrder,
    page,
    pageSize,
    settingsLoaded,
  ]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const handleScheduleChange = (nextSchedule) => {
    setScheduleFilter(nextSchedule);
    setPage(1);
    if (nextSchedule === 'all') {
      setSearchParams({});
    } else {
      setSearchParams({ schedule: nextSchedule });
    }
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setProjectFilter('');
    setAssigneeFilter('');
    setStatusFilter('');
    setPriorityFilter('');
    setScheduleFilter('all');
    setSearchParams({});
    setSortBy('createdAt');
    setSortOrder('desc');
    setPage(1);
  };

  const handleSaveTask = async (payload) => {
    setSubmitting(true);
    setFormError('');
    try {
      if (editingTask) {
        await taskService.updateTask(editingTask.id, payload);
        setSuccessMessage('Task updated successfully.');
      } else {
        await taskService.createTask(payload);
        setSuccessMessage('Task created successfully.');
      }
      setModalOpen(false);
      setEditingTask(null);
      await fetchTasks();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to save task.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!taskToDelete) return;
    setDeleting(true);
    setError('');
    try {
      await taskService.deleteTask(taskToDelete.id);
      setSuccessMessage(`Task "${taskToDelete.title}" deleted successfully.`);
      setTaskToDelete(null);
      if (tasks.length === 1 && page > 1) {
        setPage((p) => p - 1);
      } else {
        fetchTasks();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete task.');
      setTaskToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const hasFilters = Boolean(
    searchInput ||
      projectFilter ||
      (isAdmin && assigneeFilter) ||
      statusFilter ||
      priorityFilter ||
      scheduleFilter !== 'all'
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Project Tasks</h2>
          <p className="mt-1 text-sm text-slate-500">
            Track deliverables, priorities, overdue items, and upcoming deadlines across projects.
          </p>
        </div>

        {canManageTasks && (
          <button
            type="button"
            onClick={() => {
              setEditingTask(null);
              setFormError('');
              setModalOpen(true);
            }}
            disabled={projects.length === 0}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add Task</span>
          </button>
        )}
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Pending Tasks" value={summary.pendingTasks} icon={Clock} tone="indigo" />
        <StatCard
          title="Completed Tasks"
          value={summary.completedTasks}
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          title="Overdue Tasks"
          value={summary.overdueTasks}
          icon={AlertTriangle}
          tone="rose"
        />
        <StatCard
          title="Upcoming Tasks"
          value={summary.upcomingTasks}
          icon={CalendarClock}
          tone="amber"
        />
      </div>

      {successMessage && (
        <AlertBanner
          type="success"
          message={successMessage}
          onClose={() => setSuccessMessage('')}
        />
      )}

      {error && <AlertBanner type="error" message={error} onClose={() => setError('')} />}

      <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
        {/* Schedule Tabs + Filters */}
        <div className="border-b border-slate-200 p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'all', label: 'All Tasks' },
              { id: 'overdue', label: `Overdue (${summary.overdueTasks})` },
              { id: 'upcoming', label: `Upcoming (${summary.upcomingTasks})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleScheduleChange(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  scheduleFilter === tab.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className={isAdmin ? 'relative md:col-span-2' : 'relative md:col-span-3'}>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search title, project..."
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              />
            </div>

            <div className={isAdmin ? 'md:col-span-2' : 'md:col-span-3'}>
              <select
                value={projectFilter}
                onChange={(e) => {
                  setProjectFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by project"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-slate-900 focus:outline-none"
              >
                <option value="">All Projects</option>
                {projects.map((proj) => (
                  <option key={proj.id} value={String(proj.id)}>
                    {formatProjectCode(proj.id)} — {proj.projectName}
                  </option>
                ))}
              </select>
            </div>

            {isAdmin && (
              <div className="md:col-span-2">
                <select
                  value={assigneeFilter}
                  onChange={(e) => {
                    setAssigneeFilter(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Filter by project assignee"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-slate-900 focus:outline-none"
                >
                  <option value="">All Assignees</option>
                  <option value="unassigned">Unassigned</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={String(emp.id)}>
                      {emp.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="md:col-span-2">
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by status"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-slate-900 focus:outline-none"
              >
                <option value="">All Statuses</option>
                {TASK_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                value={priorityFilter}
                onChange={(e) => {
                  setPriorityFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by priority"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-slate-900 focus:outline-none"
              >
                <option value="">All Priorities</option>
                {TASK_PRIORITIES.map((priority) => (
                  <option key={priority} value={priority}>
                    {priority}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2 flex gap-2">
              <select
                value={`${sortBy}:${sortOrder}`}
                onChange={(e) => {
                  const [nextField, nextOrder] = e.target.value.split(':');
                  setSortBy(nextField);
                  setSortOrder(nextOrder);
                  setPage(1);
                }}
                aria-label="Sort tasks"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-700 focus:border-slate-900 focus:outline-none"
              >
                <option value="createdAt:desc">Newest</option>
                <option value="dueDate:asc">Due (Earliest)</option>
                <option value="dueDate:desc">Due (Latest)</option>
                <option value="title:asc">Title (A–Z)</option>
              </select>
              <button
                type="button"
                onClick={handleResetFilters}
                disabled={!hasFilters && sortBy === 'createdAt' && sortOrder === 'desc'}
                title="Reset filters"
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-16 text-slate-500 gap-3">
            <Loader2 className="h-6 w-6 animate-spin text-slate-900" />
            <p className="text-sm">Loading tasks...</p>
          </div>
        ) : tasks.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
              <CheckSquare className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-sm font-semibold text-slate-900">
              {hasFilters ? 'No matching tasks found' : 'No project tasks created yet'}
            </h3>
            <p className="mt-1 text-sm text-slate-500 max-w-sm">
              {hasFilters
                ? 'Try clearing or adjusting your search query and filters.'
                : 'Create tasks under any project to track deliverables and due dates.'}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Task ID
                    </th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Task Title
                    </th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Project (Budget)
                    </th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Status
                    </th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Priority
                    </th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Start Date
                    </th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Due Date
                    </th>
                    {canManageTasks && (
                      <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Actions
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {tasks.map((task) => {
                    const overdue = isTaskOverdue(task);
                    return (
                      <tr key={task.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-4 py-3.5 text-xs font-mono font-medium text-slate-600 whitespace-nowrap">
                          {formatTaskCode(task.id)}
                        </td>
                        <td className="px-4 py-3.5 text-sm font-medium text-slate-900 max-w-[240px]">
                          <div className="truncate">{task.title}</div>
                          {overdue && (
                            <span className="mt-1 inline-flex items-center gap-1 rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 border border-rose-200">
                              <AlertTriangle className="h-3 w-3" />
                              Overdue
                            </span>
                          )}
                          {(task.createdBy?.name || task.updatedBy?.name) && (
                            <p className="mt-0.5 text-[11px] font-normal text-slate-400 truncate">
                              {task.updatedBy?.name
                                ? `Updated by ${task.updatedBy.name}`
                                : `By ${task.createdBy.name}`}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-sm text-slate-700 whitespace-nowrap">
                          {task.project ? (
                            <Link
                              to={`/projects/${task.project.id}`}
                              className="hover:text-indigo-600 font-medium"
                            >
                              <div>{task.project.projectName}</div>
                              <div className="text-xs text-slate-400">
                                {formatProjectCode(task.project.id)} ·{' '}
                                {formatCurrency(task.project.budget)}
                              </div>
                            </Link>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <StatusBadge status={task.status} />
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <PriorityBadge priority={task.priority} />
                        </td>
                        <td className="px-4 py-3.5 text-sm text-slate-600 whitespace-nowrap">
                          {formatDate(task.startDate)}
                        </td>
                        <td
                          className={`px-4 py-3.5 text-sm whitespace-nowrap ${
                            overdue ? 'text-rose-600 font-medium' : 'text-slate-600'
                          }`}
                        >
                          {formatDate(task.dueDate)}
                        </td>
                        {canManageTasks && (
                          <td className="px-4 py-3.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingTask(task);
                                  setFormError('');
                                  setModalOpen(true);
                                }}
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600 cursor-pointer"
                                title="Edit task"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setTaskToDelete(task)}
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                                title="Delete task"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <Pagination
              page={pagination.page}
              totalPages={pagination.totalPages}
              total={pagination.total}
              limit={pagination.limit}
              onPageChange={setPage}
            />
          </>
        )}
      </div>

      <TaskModal
        isOpen={modalOpen}
        initialData={editingTask}
        projects={projects}
        submitting={submitting}
        apiError={formError}
        onSubmit={handleSaveTask}
        onClose={() => !submitting && setModalOpen(false)}
      />

      <ConfirmModal
        isOpen={Boolean(taskToDelete)}
        title="Delete Task"
        message={
          taskToDelete
            ? `Are you sure you want to delete "${taskToDelete.title}"? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete Task"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => !deleting && setTaskToDelete(null)}
      />
    </div>
  );
}
