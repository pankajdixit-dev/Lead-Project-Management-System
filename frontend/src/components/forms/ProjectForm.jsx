import { useState } from 'react';
import { Loader2, Save } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { mergeAssigneeOption, useEmployeeOptions } from '../../hooks/useEmployeeOptions';
import {
  PROJECT_PRIORITIES,
  PROJECT_STATUSES,
  formatProjectCode,
  toDateInputValue,
} from '../../utils/formatters';
import AlertBanner from '../common/AlertBanner';
import ProgressBar from '../common/ProgressBar';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ProjectForm({
  initialData = null,
  onSubmit,
  onCancel,
  submitLabel = 'Save Project',
  submitting = false,
  apiError = '',
}) {
  const isEdit = Boolean(initialData?.id);
  const { user, isAdmin } = useAuth();
  const { employees } = useEmployeeOptions();
  const assigneeOptions = mergeAssigneeOption(employees, initialData?.assignedTo);

  const [formData, setFormData] = useState({
    projectName: initialData?.projectName || '',
    clientName: initialData?.clientName || '',
    companyName: initialData?.companyName || '',
    clientEmail: initialData?.clientEmail || '',
    clientPhone: initialData?.clientPhone || '',
    budget:
      initialData?.budget !== null && initialData?.budget !== undefined
        ? String(initialData.budget)
        : '',
    startDate: toDateInputValue(initialData?.startDate),
    deadline: toDateInputValue(initialData?.deadline),
    status: initialData?.status || 'Planning',
    priority: initialData?.priority || 'Medium',
    progress:
      initialData?.progress !== null && initialData?.progress !== undefined
        ? Number(initialData.progress)
        : 0,
    assignedToId: initialData?.assignedToId ? String(initialData.assignedToId) : '',
    description: initialData?.description || '',
  });

  const [errors, setErrors] = useState({});

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === 'progress' ? Number(value) : value,
    }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const validate = () => {
    const nextErrors = {};

    if (!formData.projectName.trim()) {
      nextErrors.projectName = 'Project name is required.';
    }
    if (!formData.clientName.trim()) {
      nextErrors.clientName = 'Client name is required.';
    }
    if (!formData.clientEmail.trim()) {
      nextErrors.clientEmail = 'Client email is required.';
    } else if (!EMAIL_REGEX.test(formData.clientEmail.trim())) {
      nextErrors.clientEmail = 'Please enter a valid email address.';
    }
    if (!formData.clientPhone.trim()) {
      nextErrors.clientPhone = 'Client phone is required.';
    } else if (formData.clientPhone.trim().length < 6) {
      nextErrors.clientPhone = 'Please enter a valid phone number.';
    }
    if (formData.budget !== '') {
      const budgetNum = Number(formData.budget);
      if (!Number.isFinite(budgetNum) || budgetNum < 0) {
        nextErrors.budget = 'Budget must be a non-negative number.';
      }
    }
    if (formData.startDate && formData.deadline && formData.deadline < formData.startDate) {
      nextErrors.deadline = 'Deadline cannot be earlier than the start date.';
    }
    if (!Number.isInteger(formData.progress) || formData.progress < 0 || formData.progress > 100) {
      nextErrors.progress = 'Progress must be an integer between 0 and 100.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    const submitPayload = {
      projectName: formData.projectName.trim(),
      clientName: formData.clientName.trim(),
      companyName: formData.companyName.trim() || null,
      clientEmail: formData.clientEmail.trim(),
      clientPhone: formData.clientPhone.trim(),
      budget: formData.budget === '' ? null : Number(formData.budget),
      startDate: formData.startDate || null,
      deadline: formData.deadline || null,
      status: formData.status,
      priority: formData.priority,
      progress: Number(formData.progress),
      description: formData.description.trim() || null,
    };

    if (isAdmin) {
      submitPayload.assignedToId = formData.assignedToId ? Number(formData.assignedToId) : null;
    }

    onSubmit(submitPayload);
  };

  const inputBase =
    'w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 disabled:bg-slate-50';

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      {apiError && <AlertBanner type="error" message={apiError} />}

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">Project ID</label>
          <input
            type="text"
            value={isEdit ? formatProjectCode(initialData.id) : 'Auto Generated'}
            disabled
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-500"
          />
        </div>

        <div>
          <label htmlFor="projectName" className="block text-sm font-medium text-slate-700 mb-1.5">
            Project Name <span className="text-rose-500">*</span>
          </label>
          <input
            id="projectName"
            name="projectName"
            type="text"
            value={formData.projectName}
            onChange={handleChange}
            placeholder="e.g., E-Commerce Customer Portal"
            className={inputBase}
            disabled={submitting}
          />
          {errors.projectName && (
            <p className="mt-1 text-xs text-rose-600">{errors.projectName}</p>
          )}
        </div>

        <div>
          <label htmlFor="clientName" className="block text-sm font-medium text-slate-700 mb-1.5">
            Client Name <span className="text-rose-500">*</span>
          </label>
          <input
            id="clientName"
            name="clientName"
            type="text"
            value={formData.clientName}
            onChange={handleChange}
            placeholder="e.g., Aarav Mehta"
            className={inputBase}
            disabled={submitting}
          />
          {errors.clientName && (
            <p className="mt-1 text-xs text-rose-600">{errors.clientName}</p>
          )}
        </div>

        <div>
          <label htmlFor="companyName" className="block text-sm font-medium text-slate-700 mb-1.5">
            Company Name
          </label>
          <input
            id="companyName"
            name="companyName"
            type="text"
            value={formData.companyName}
            onChange={handleChange}
            placeholder="e.g., Alpha Tech Solutions"
            className={inputBase}
            disabled={submitting}
          />
        </div>

        <div>
          <label htmlFor="clientEmail" className="block text-sm font-medium text-slate-700 mb-1.5">
            Client Email <span className="text-rose-500">*</span>
          </label>
          <input
            id="clientEmail"
            name="clientEmail"
            type="email"
            value={formData.clientEmail}
            onChange={handleChange}
            placeholder="client@company.com"
            className={inputBase}
            disabled={submitting}
          />
          {errors.clientEmail && (
            <p className="mt-1 text-xs text-rose-600">{errors.clientEmail}</p>
          )}
        </div>

        <div>
          <label htmlFor="clientPhone" className="block text-sm font-medium text-slate-700 mb-1.5">
            Client Phone <span className="text-rose-500">*</span>
          </label>
          <input
            id="clientPhone"
            name="clientPhone"
            type="text"
            value={formData.clientPhone}
            onChange={handleChange}
            placeholder="+1 555 123 4567"
            className={inputBase}
            disabled={submitting}
          />
          {errors.clientPhone && (
            <p className="mt-1 text-xs text-rose-600">{errors.clientPhone}</p>
          )}
        </div>

        <div>
          <label htmlFor="status" className="block text-sm font-medium text-slate-700 mb-1.5">
            Project Status
          </label>
          <select
            id="status"
            name="status"
            value={formData.status}
            onChange={handleChange}
            className={inputBase}
            disabled={submitting}
          >
            {PROJECT_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="priority" className="block text-sm font-medium text-slate-700 mb-1.5">
            Priority
          </label>
          <select
            id="priority"
            name="priority"
            value={formData.priority}
            onChange={handleChange}
            className={inputBase}
            disabled={submitting}
          >
            {PROJECT_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="budget" className="block text-sm font-medium text-slate-700 mb-1.5">
            Budget (INR)
          </label>
          <input
            id="budget"
            name="budget"
            type="number"
            min="0"
            step="0.01"
            value={formData.budget}
            onChange={handleChange}
            placeholder="125000"
            className={inputBase}
            disabled={submitting}
          />
          {errors.budget && <p className="mt-1 text-xs text-rose-600">{errors.budget}</p>}
        </div>

        <div>
          <label htmlFor="progress" className="block text-sm font-medium text-slate-700 mb-1.5">
            Progress ({formData.progress}%)
          </label>
          <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
            <input
              id="progress"
              name="progress"
              type="range"
              min="0"
              max="100"
              step="5"
              value={formData.progress}
              onChange={handleChange}
              className="w-full accent-slate-900 cursor-pointer"
              disabled={submitting}
            />
            <ProgressBar value={formData.progress} />
          </div>
          {errors.progress && <p className="mt-1 text-xs text-rose-600">{errors.progress}</p>}
        </div>

        <div>
          <label htmlFor="startDate" className="block text-sm font-medium text-slate-700 mb-1.5">
            Start Date
          </label>
          <input
            id="startDate"
            name="startDate"
            type="date"
            value={formData.startDate}
            onChange={handleChange}
            className={inputBase}
            disabled={submitting}
          />
        </div>

        <div>
          <label htmlFor="deadline" className="block text-sm font-medium text-slate-700 mb-1.5">
            Deadline
          </label>
          <input
            id="deadline"
            name="deadline"
            type="date"
            value={formData.deadline}
            onChange={handleChange}
            className={inputBase}
            disabled={submitting}
          />
          {errors.deadline && <p className="mt-1 text-xs text-rose-600">{errors.deadline}</p>}
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="assignedToId" className="block text-sm font-medium text-slate-700 mb-1.5">
            Assigned Employee
          </label>
          {isAdmin ? (
            <select
              id="assignedToId"
              name="assignedToId"
              value={formData.assignedToId}
              onChange={handleChange}
              className={inputBase}
              disabled={submitting}
            >
              <option value="">Unassigned</option>
              {assigneeOptions.map((emp) => (
                <option key={emp.id} value={String(emp.id)}>
                  {emp.name}
                  {emp.designation ? ` (${emp.designation})` : ''}
                  {emp.isCurrentInactive ? ' — Inactive' : ''}
                </option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              value={
                isEdit
                  ? initialData?.assignedTo?.name || user?.name || 'Assigned to you'
                  : `${user?.name || 'Current user'} (Auto-assigned)`
              }
              disabled
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-500"
            />
          )}
        </div>
      </div>

      <div>
        <label htmlFor="description" className="block text-sm font-medium text-slate-700 mb-1.5">
          Project Description / Notes
        </label>
        <textarea
          id="description"
          name="description"
          rows={4}
          value={formData.description}
          onChange={handleChange}
          placeholder="Outline project scope, milestones, deliverables, and internal notes..."
          className={inputBase}
          disabled={submitting}
        />
      </div>

      <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Saving...</span>
            </>
          ) : (
            <>
              <Save className="h-4 w-4" />
              <span>{submitLabel}</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}
