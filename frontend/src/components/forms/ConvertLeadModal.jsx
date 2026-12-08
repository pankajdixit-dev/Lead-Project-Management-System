import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, FolderPlus, Loader2, X } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { mergeAssigneeOption, useEmployeeOptions } from '../../hooks/useEmployeeOptions';
import {
  PROJECT_PRIORITIES,
  formatCurrency,
  formatDate,
  formatLeadCode,
} from '../../utils/formatters';
import AlertBanner from '../common/AlertBanner';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ConvertLeadModal({
  isOpen,
  lead,
  submitting = false,
  apiError = '',
  onConfirm,
  onClose,
}) {
  const { isAdmin } = useAuth();
  const { employees } = useEmployeeOptions();
  const assigneeOptions = mergeAssigneeOption(employees, lead?.assignedTo);

  const [step, setStep] = useState('form');
  const [errors, setErrors] = useState({});
  const [formData, setFormData] = useState({
    projectName: '',
    clientName: '',
    companyName: '',
    clientEmail: '',
    clientPhone: '',
    budget: '',
    priority: 'Medium',
    startDate: '',
    deadline: '',
    assignedToId: '',
    description: '',
  });

  useEffect(() => {
    if (isOpen && lead) {
      setStep('form');
      setErrors({});
      setFormData({
        projectName: '',
        clientName: lead.leadName || '',
        companyName: lead.companyName || '',
        clientEmail: lead.email || '',
        clientPhone: lead.mobile || '',
        budget:
          lead.estimatedBudget !== null && lead.estimatedBudget !== undefined
            ? String(lead.estimatedBudget)
            : '',
        priority: 'Medium',
        startDate: '',
        deadline: '',
        assignedToId: lead.assignedToId ? String(lead.assignedToId) : '',
        description: lead.description || '',
      });
    }
  }, [isOpen, lead]);

  if (!isOpen || !lead) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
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

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleReview = (e) => {
    e.preventDefault();
    if (!validate()) return;
    setStep('confirm');
  };

  const handleFinalSubmit = () => {
    const payload = {
      projectName: formData.projectName.trim(),
      clientName: formData.clientName.trim(),
      companyName: formData.companyName.trim() || null,
      clientEmail: formData.clientEmail.trim(),
      clientPhone: formData.clientPhone.trim(),
      budget: formData.budget === '' ? null : Number(formData.budget),
      priority: formData.priority,
      startDate: formData.startDate || null,
      deadline: formData.deadline || null,
      description: formData.description.trim() || null,
    };

    if (isAdmin) {
      payload.assignedToId = formData.assignedToId ? Number(formData.assignedToId) : null;
    }

    onConfirm(payload);
  };

  const inputBase =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 disabled:bg-slate-50';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-xl my-8">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200">
              <FolderPlus className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Convert Lead to Project
              </h3>
              <p className="text-xs text-slate-500">
                Source Lead: {formatLeadCode(lead.id)} — {lead.leadName}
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

        <div className="p-6">
          {apiError && (
            <div className="mb-4">
              <AlertBanner type="error" message={apiError} />
            </div>
          )}

          {step === 'form' ? (
            <form onSubmit={handleReview} className="space-y-5" noValidate>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium uppercase tracking-wider text-slate-500 mb-1">
                    Related Lead ID
                  </label>
                  <input
                    type="text"
                    value={formatLeadCode(lead.id)}
                    disabled
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="convert-projectName"
                    className="block text-sm font-medium text-slate-700 mb-1"
                  >
                    Project Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="convert-projectName"
                    name="projectName"
                    type="text"
                    value={formData.projectName}
                    onChange={handleChange}
                    placeholder={`e.g., ${lead.interestedService || 'Client Web Platform'}`}
                    className={inputBase}
                    disabled={submitting}
                  />
                  {errors.projectName && (
                    <p className="mt-1 text-xs text-rose-600">{errors.projectName}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="convert-clientName"
                    className="block text-sm font-medium text-slate-700 mb-1"
                  >
                    Client Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="convert-clientName"
                    name="clientName"
                    type="text"
                    value={formData.clientName}
                    onChange={handleChange}
                    className={inputBase}
                    disabled={submitting}
                  />
                  {errors.clientName && (
                    <p className="mt-1 text-xs text-rose-600">{errors.clientName}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="convert-companyName"
                    className="block text-sm font-medium text-slate-700 mb-1"
                  >
                    Company Name
                  </label>
                  <input
                    id="convert-companyName"
                    name="companyName"
                    type="text"
                    value={formData.companyName}
                    onChange={handleChange}
                    className={inputBase}
                    disabled={submitting}
                  />
                </div>

                <div>
                  <label
                    htmlFor="convert-clientEmail"
                    className="block text-sm font-medium text-slate-700 mb-1"
                  >
                    Client Email <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="convert-clientEmail"
                    name="clientEmail"
                    type="email"
                    value={formData.clientEmail}
                    onChange={handleChange}
                    className={inputBase}
                    disabled={submitting}
                  />
                  {errors.clientEmail && (
                    <p className="mt-1 text-xs text-rose-600">{errors.clientEmail}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="convert-clientPhone"
                    className="block text-sm font-medium text-slate-700 mb-1"
                  >
                    Client Phone <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="convert-clientPhone"
                    name="clientPhone"
                    type="text"
                    value={formData.clientPhone}
                    onChange={handleChange}
                    className={inputBase}
                    disabled={submitting}
                  />
                  {errors.clientPhone && (
                    <p className="mt-1 text-xs text-rose-600">{errors.clientPhone}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="convert-budget"
                    className="block text-sm font-medium text-slate-700 mb-1"
                  >
                    Project Budget (INR)
                  </label>
                  <input
                    id="convert-budget"
                    name="budget"
                    type="number"
                    min="0"
                    step="0.01"
                    value={formData.budget}
                    onChange={handleChange}
                    placeholder="100000"
                    className={inputBase}
                    disabled={submitting}
                  />
                  {errors.budget && <p className="mt-1 text-xs text-rose-600">{errors.budget}</p>}
                </div>

                <div>
                  <label
                    htmlFor="convert-priority"
                    className="block text-sm font-medium text-slate-700 mb-1"
                  >
                    Priority
                  </label>
                  <select
                    id="convert-priority"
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
                  <label
                    htmlFor="convert-startDate"
                    className="block text-sm font-medium text-slate-700 mb-1"
                  >
                    Start Date
                  </label>
                  <input
                    id="convert-startDate"
                    name="startDate"
                    type="date"
                    value={formData.startDate}
                    onChange={handleChange}
                    className={inputBase}
                    disabled={submitting}
                  />
                </div>

                <div>
                  <label
                    htmlFor="convert-deadline"
                    className="block text-sm font-medium text-slate-700 mb-1"
                  >
                    Deadline
                  </label>
                  <input
                    id="convert-deadline"
                    name="deadline"
                    type="date"
                    value={formData.deadline}
                    onChange={handleChange}
                    className={inputBase}
                    disabled={submitting}
                  />
                  {errors.deadline && (
                    <p className="mt-1 text-xs text-rose-600">{errors.deadline}</p>
                  )}
                </div>

                {isAdmin && (
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="convert-assignedToId"
                      className="block text-sm font-medium text-slate-700 mb-1"
                    >
                      Assign Project To
                    </label>
                    <select
                      id="convert-assignedToId"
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
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="convert-description"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Project Description
                </label>
                <textarea
                  id="convert-description"
                  name="description"
                  rows={3}
                  value={formData.description}
                  onChange={handleChange}
                  placeholder="Enter project scope and deliverables..."
                  className={inputBase}
                  disabled={submitting}
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={submitting}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 cursor-pointer"
                >
                  <span>Continue to Confirm</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-5">
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-emerald-900">
                <p className="font-medium">Confirm Lead-to-Project Conversion</p>
                <p className="mt-1 text-xs text-emerald-800">
                  This will create a new project linked to {formatLeadCode(lead.id)} and mark the
                  lead status as <strong>Converted</strong>. Each lead can only be converted once.
                </p>
              </div>

              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-lg border border-slate-200 bg-slate-50/60 p-4 text-sm">
                <div>
                  <dt className="text-xs text-slate-500">Project Name</dt>
                  <dd className="font-medium text-slate-900">{formData.projectName}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Client</dt>
                  <dd className="font-medium text-slate-900">
                    {formData.clientName}
                    {formData.companyName ? ` (${formData.companyName})` : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Budget</dt>
                  <dd className="font-medium text-slate-900">
                    {formatCurrency(formData.budget === '' ? null : Number(formData.budget))}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Priority</dt>
                  <dd className="font-medium text-slate-900">{formData.priority}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Start Date</dt>
                  <dd className="font-medium text-slate-900">{formatDate(formData.startDate)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Deadline</dt>
                  <dd className="font-medium text-slate-900">{formatDate(formData.deadline)}</dd>
                </div>
              </dl>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setStep('form')}
                  disabled={submitting}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
                >
                  Back to Edit
                </button>
                <button
                  type="button"
                  onClick={handleFinalSubmit}
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Converting...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Confirm & Create Project</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
