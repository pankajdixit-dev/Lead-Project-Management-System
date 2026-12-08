import { useEffect, useState } from 'react';
import { CheckSquare, Loader2, Save, X } from 'lucide-react';
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  formatProjectCode,
  toDateInputValue,
} from '../../utils/formatters';
import AlertBanner from '../common/AlertBanner';

export default function TaskModal({
  isOpen,
  initialData = null,
  projects = [],
  lockedProjectId = null,
  submitting = false,
  apiError = '',
  onSubmit,
  onClose,
}) {
  const isEdit = Boolean(initialData?.id);

  const [formData, setFormData] = useState({
    projectId: '',
    title: '',
    description: '',
    status: 'To Do',
    priority: 'Medium',
    startDate: '',
    dueDate: '',
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});

    if (initialData) {
      setFormData({
        projectId: String(lockedProjectId || initialData.projectId || ''),
        title: initialData.title || '',
        description: initialData.description || '',
        status: initialData.status || 'To Do',
        priority: initialData.priority || 'Medium',
        startDate: toDateInputValue(initialData.startDate),
        dueDate: toDateInputValue(initialData.dueDate),
      });
    } else {
      setFormData({
        projectId: lockedProjectId
          ? String(lockedProjectId)
          : projects[0]?.id
            ? String(projects[0].id)
            : '',
        title: '',
        description: '',
        status: 'To Do',
        priority: 'Medium',
        startDate: '',
        dueDate: '',
      });
    }
  }, [isOpen, initialData, lockedProjectId, projects]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const validate = () => {
    const nextErrors = {};
    if (!lockedProjectId && !formData.projectId) {
      nextErrors.projectId = 'Please select a project.';
    }
    if (!formData.title.trim()) {
      nextErrors.title = 'Task title is required.';
    }
    if (formData.startDate && formData.dueDate && formData.dueDate < formData.startDate) {
      nextErrors.dueDate = 'Due date cannot be earlier than the start date.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    const payload = {
      title: formData.title.trim(),
      description: formData.description.trim() || null,
      status: formData.status,
      priority: formData.priority,
      startDate: formData.startDate || null,
      dueDate: formData.dueDate || null,
    };

    if (!lockedProjectId && formData.projectId) {
      payload.projectId = Number(formData.projectId);
    }

    onSubmit(payload);
  };

  const inputBase =
    'w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 disabled:bg-slate-50';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl my-8">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-800">
              <CheckSquare className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                {isEdit ? 'Edit Task' : 'Add Project Task'}
              </h3>
              <p className="text-xs text-slate-500">
                Manage task status, priority, and schedule dates.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4" noValidate>
          {apiError && <AlertBanner type="error" message={apiError} />}

          {!lockedProjectId && (
            <div>
              <label htmlFor="task-projectId" className="block text-sm font-medium text-slate-700 mb-1">
                Project <span className="text-rose-500">*</span>
              </label>
              <select
                id="task-projectId"
                name="projectId"
                value={formData.projectId}
                onChange={handleChange}
                className={inputBase}
                disabled={submitting}
              >
                <option value="">Select a project...</option>
                {projects.map((proj) => (
                  <option key={proj.id} value={String(proj.id)}>
                    {formatProjectCode(proj.id)} — {proj.projectName} ({proj.clientName})
                  </option>
                ))}
              </select>
              {errors.projectId && <p className="mt-1 text-xs text-rose-600">{errors.projectId}</p>}
            </div>
          )}

          <div>
            <label htmlFor="task-title" className="block text-sm font-medium text-slate-700 mb-1">
              Task Title <span className="text-rose-500">*</span>
            </label>
            <input
              id="task-title"
              name="title"
              type="text"
              value={formData.title}
              onChange={handleChange}
              placeholder="e.g., Implement payment webhook verification"
              className={inputBase}
              disabled={submitting}
            />
            {errors.title && <p className="mt-1 text-xs text-rose-600">{errors.title}</p>}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="task-status" className="block text-sm font-medium text-slate-700 mb-1">
                Status
              </label>
              <select
                id="task-status"
                name="status"
                value={formData.status}
                onChange={handleChange}
                className={inputBase}
                disabled={submitting}
              >
                {TASK_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="task-priority" className="block text-sm font-medium text-slate-700 mb-1">
                Priority
              </label>
              <select
                id="task-priority"
                name="priority"
                value={formData.priority}
                onChange={handleChange}
                className={inputBase}
                disabled={submitting}
              >
                {TASK_PRIORITIES.map((priority) => (
                  <option key={priority} value={priority}>
                    {priority}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="task-startDate" className="block text-sm font-medium text-slate-700 mb-1">
                Start Date
              </label>
              <input
                id="task-startDate"
                name="startDate"
                type="date"
                value={formData.startDate}
                onChange={handleChange}
                className={inputBase}
                disabled={submitting}
              />
            </div>

            <div>
              <label htmlFor="task-dueDate" className="block text-sm font-medium text-slate-700 mb-1">
                Due Date
              </label>
              <input
                id="task-dueDate"
                name="dueDate"
                type="date"
                value={formData.dueDate}
                onChange={handleChange}
                className={inputBase}
                disabled={submitting}
              />
              {errors.dueDate && <p className="mt-1 text-xs text-rose-600">{errors.dueDate}</p>}
            </div>
          </div>

          <div>
            <label htmlFor="task-description" className="block text-sm font-medium text-slate-700 mb-1">
              Description
            </label>
            <textarea
              id="task-description"
              name="description"
              rows={3}
              value={formData.description}
              onChange={handleChange}
              placeholder="Add acceptance criteria, technical notes, or checklist items..."
              className={inputBase}
              disabled={submitting}
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  <span>{isEdit ? 'Update Task' : 'Create Task'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
