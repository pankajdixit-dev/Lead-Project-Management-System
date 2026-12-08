import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckSquare,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import taskService from '../../services/taskService';
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  formatDate,
  formatTaskCode,
  isTaskOverdue,
} from '../../utils/formatters';
import AlertBanner from '../common/AlertBanner';
import ConfirmModal from '../common/ConfirmModal';
import PriorityBadge from '../common/PriorityBadge';
import ProgressBar from '../common/ProgressBar';
import StatusBadge from '../common/StatusBadge';
import TaskModal from '../forms/TaskModal';

export default function ProjectTasksSection({ projectId }) {
  const { hasPermission } = useAuth();
  const canManageTasks = hasPermission('canManageTasks');
  const [tasks, setTasks] = useState([]);
  const [summary, setSummary] = useState({
    totalTasks: 0,
    completedTasks: 0,
    pendingTasks: 0,
    overdueTasks: 0,
    upcomingTasks: 0,
    completionPercent: 0,
  });

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [scheduleFilter, setScheduleFilter] = useState('all');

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
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await taskService.getProjectTasks(projectId, {
        search: debouncedSearch || undefined,
        status: statusFilter || undefined,
        priority: priorityFilter || undefined,
        schedule: scheduleFilter !== 'all' ? scheduleFilter : undefined,
      });
      setTasks(response.data?.tasks || []);
      if (response.data?.taskSummary) {
        setSummary(response.data.taskSummary);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load project tasks.');
    } finally {
      setLoading(false);
    }
  }, [projectId, debouncedSearch, statusFilter, priorityFilter, scheduleFilter]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const handleOpenAdd = () => {
    setEditingTask(null);
    setFormError('');
    setModalOpen(true);
  };

  const handleOpenEdit = (task) => {
    setEditingTask(task);
    setFormError('');
    setModalOpen(true);
  };

  const handleSaveTask = async (payload) => {
    setSubmitting(true);
    setFormError('');
    try {
      if (editingTask) {
        await taskService.updateProjectTask(projectId, editingTask.id, payload);
        setSuccessMessage('Task updated successfully.');
      } else {
        await taskService.createProjectTask(projectId, payload);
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

  const handleQuickStatusChange = async (task, nextStatus) => {
    if (task.status === nextStatus) return;
    setError('');
    try {
      await taskService.updateProjectTask(projectId, task.id, { status: nextStatus });
      setSuccessMessage(`Task "${task.title}" marked as ${nextStatus}.`);
      await fetchTasks();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update task status.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!taskToDelete) return;
    setDeleting(true);
    setError('');
    try {
      await taskService.deleteProjectTask(projectId, taskToDelete.id);
      setSuccessMessage(`Task "${taskToDelete.title}" deleted successfully.`);
      setTaskToDelete(null);
      await fetchTasks();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete task.');
      setTaskToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const hasFilters = Boolean(
    searchInput || statusFilter || priorityFilter || scheduleFilter !== 'all'
  );

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 px-6 py-4">
        <div className="flex items-center gap-2.5">
          <CheckSquare className="h-4 w-4 text-slate-700" />
          <h3 className="text-base font-semibold text-slate-900">Project Tasks</h3>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
            {summary.totalTasks}
          </span>
        </div>

        {canManageTasks && (
          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add Task</span>
          </button>
        )}
      </div>

      <div className="p-6 space-y-5">
        {/* Task Completion Progress */}
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Task Completion Progress
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                {summary.completedTasks} of {summary.totalTasks} tasks completed
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-md border border-slate-200 bg-white px-2 py-1 font-medium text-slate-700">
                Pending: {summary.pendingTasks}
              </span>
              <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-1 font-medium text-amber-800">
                Upcoming: {summary.upcomingTasks}
              </span>
              <span className="rounded-md border border-rose-200 bg-rose-50 px-2 py-1 font-medium text-rose-700">
                Overdue: {summary.overdueTasks}
              </span>
            </div>
          </div>
          <ProgressBar value={summary.completionPercent} />
        </div>

        {successMessage && (
          <AlertBanner
            type="success"
            message={successMessage}
            onClose={() => setSuccessMessage('')}
          />
        )}

        {error && <AlertBanner type="error" message={error} onClose={() => setError('')} />}

        {/* Filters */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search tasks..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            />
          </div>

          <div className="md:col-span-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter tasks by status"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-slate-900 focus:outline-none"
            >
              <option value="">All Statuses</option>
              {TASK_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              aria-label="Filter tasks by priority"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-slate-900 focus:outline-none"
            >
              <option value="">All Priorities</option>
              {TASK_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={scheduleFilter}
              onChange={(e) => setScheduleFilter(e.target.value)}
              aria-label="Filter tasks by schedule"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-slate-900 focus:outline-none"
            >
              <option value="all">All Dates</option>
              <option value="overdue">Overdue</option>
              <option value="upcoming">Upcoming</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <button
              type="button"
              onClick={() => {
                setSearchInput('');
                setDebouncedSearch('');
                setStatusFilter('');
                setPriorityFilter('');
                setScheduleFilter('all');
              }}
              disabled={!hasFilters}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {/* Task List */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-12 text-slate-500 gap-2.5">
            <Loader2 className="h-5 w-5 animate-spin text-slate-900" />
            <p className="text-sm">Loading tasks...</p>
          </div>
        ) : tasks.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/50 px-6 py-12 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500">
              <CheckSquare className="h-5 w-5" />
            </div>
            <h4 className="mt-3 text-sm font-semibold text-slate-900">
              {hasFilters ? 'No matching tasks found' : 'No tasks added to this project yet'}
            </h4>
            <p className="mt-1 text-xs text-slate-500 max-w-sm">
              {hasFilters
                ? 'Try clearing or adjusting your search and filters.'
                : 'Break this project down into actionable tasks with priorities and due dates.'}
            </p>
            {!hasFilters && canManageTasks && (
              <button
                type="button"
                onClick={handleOpenAdd}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add First Task</span>
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
            {tasks.map((task) => {
              const overdue = isTaskOverdue(task);
              return (
                <div
                  key={task.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between hover:bg-slate-50/60 transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono text-slate-400">
                        {formatTaskCode(task.id)}
                      </span>
                      <h4 className="text-sm font-semibold text-slate-900 break-words">
                        {task.title}
                      </h4>
                      <StatusBadge status={task.status} />
                      <PriorityBadge priority={task.priority} />
                      {overdue && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                          <AlertTriangle className="h-3 w-3" />
                          Overdue
                        </span>
                      )}
                    </div>
                    {task.description && (
                      <p className="text-xs text-slate-600 line-clamp-2">{task.description}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-0.5">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                        Start: {formatDate(task.startDate)}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 ${
                          overdue ? 'text-rose-600 font-medium' : ''
                        }`}
                      >
                        <Calendar className="h-3.5 w-3.5" />
                        Due: {formatDate(task.dueDate)}
                      </span>
                      {task.createdBy?.name && (
                        <span>Created by {task.createdBy.name}</span>
                      )}
                      {task.updatedBy?.name && (
                        <span>Updated by {task.updatedBy.name}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {canManageTasks && (
                      <>
                        <select
                          value={task.status}
                          onChange={(e) => handleQuickStatusChange(task, e.target.value)}
                          aria-label={`Change status for ${task.title}`}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-slate-900 focus:outline-none cursor-pointer"
                        >
                          {TASK_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          onClick={() => handleOpenEdit(task)}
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
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <TaskModal
        isOpen={modalOpen}
        initialData={editingTask}
        lockedProjectId={projectId}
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
    </section>
  );
}
