import { useState } from 'react';
import { Loader2, Save } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { mergeAssigneeOption, useEmployeeOptions } from '../../hooks/useEmployeeOptions';
import { LEAD_SOURCES, LEAD_STATUSES, formatLeadCode, toDateInputValue } from '../../utils/formatters';
import AlertBanner from '../common/AlertBanner';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LeadForm({
  initialData = null,
  onSubmit,
  onCancel,
  submitLabel = 'Save Lead',
  submitting = false,
  apiError = '',
}) {
  const isEdit = Boolean(initialData?.id);
  const { user, isAdmin } = useAuth();
  const { employees } = useEmployeeOptions();
  const assigneeOptions = mergeAssigneeOption(employees, initialData?.assignedTo);

  const [formData, setFormData] = useState({
    leadName: initialData?.leadName || '',
    companyName: initialData?.companyName || '',
    email: initialData?.email || '',
    mobile: initialData?.mobile || '',
    interestedService: initialData?.interestedService || '',
    source: initialData?.source || 'Website',
    estimatedBudget:
      initialData?.estimatedBudget !== null && initialData?.estimatedBudget !== undefined
        ? String(initialData.estimatedBudget)
        : '',
    followUpDate: toDateInputValue(initialData?.followUpDate),
    status: initialData?.status || 'New',
    assignedToId: initialData?.assignedToId ? String(initialData.assignedToId) : '',
    description: initialData?.description || '',
  });

  const [errors, setErrors] = useState({});

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const validate = () => {
    const nextErrors = {};

    if (!formData.leadName.trim()) {
      nextErrors.leadName = 'Client / Lead name is required.';
    }
    if (!formData.email.trim()) {
      nextErrors.email = 'Email address is required.';
    } else if (!EMAIL_REGEX.test(formData.email.trim())) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (!formData.mobile.trim()) {
      nextErrors.mobile = 'Phone / Mobile number is required.';
    } else if (formData.mobile.trim().length < 6) {
      nextErrors.mobile = 'Please enter a valid phone number.';
    }
    if (!formData.interestedService.trim()) {
      nextErrors.interestedService = 'Interested service is required.';
    }
    if (formData.estimatedBudget !== '') {
      const budgetNum = Number(formData.estimatedBudget);
      if (!Number.isFinite(budgetNum) || budgetNum < 0) {
        nextErrors.estimatedBudget = 'Estimated budget must be a non-negative number.';
      }
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    const submitPayload = {
      leadName: formData.leadName.trim(),
      companyName: formData.companyName.trim() || null,
      email: formData.email.trim(),
      mobile: formData.mobile.trim(),
      interestedService: formData.interestedService.trim(),
      source: formData.source,
      estimatedBudget: formData.estimatedBudget === '' ? null : Number(formData.estimatedBudget),
      followUpDate: formData.followUpDate || null,
      status: formData.status,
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
          <label className="block text-sm font-medium text-slate-700 mb-1.5">Lead ID</label>
          <input
            type="text"
            value={isEdit ? formatLeadCode(initialData.id) : 'Auto Generated'}
            disabled
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-500"
          />
        </div>

        <div>
          <label htmlFor="leadName" className="block text-sm font-medium text-slate-700 mb-1.5">
            Client / Lead Name <span className="text-rose-500">*</span>
          </label>
          <input
            id="leadName"
            name="leadName"
            type="text"
            value={formData.leadName}
            onChange={handleChange}
            placeholder="e.g., Rahul Sharma"
            className={inputBase}
            disabled={submitting}
          />
          {errors.leadName && <p className="mt-1 text-xs text-rose-600">{errors.leadName}</p>}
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
            placeholder="e.g., Acme Softwares Pvt Ltd"
            className={inputBase}
            disabled={submitting}
          />
        </div>

        <div>
          <label htmlFor="email" className="block text-sm font-medium text-slate-700 mb-1.5">
            Email Address <span className="text-rose-500">*</span>
          </label>
          <input
            id="email"
            name="email"
            type="email"
            value={formData.email}
            onChange={handleChange}
            placeholder="client@company.com"
            className={inputBase}
            disabled={submitting}
          />
          {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email}</p>}
        </div>

        <div>
          <label htmlFor="mobile" className="block text-sm font-medium text-slate-700 mb-1.5">
            Phone / Mobile Number <span className="text-rose-500">*</span>
          </label>
          <input
            id="mobile"
            name="mobile"
            type="text"
            value={formData.mobile}
            onChange={handleChange}
            placeholder="+1 555 234 5678"
            className={inputBase}
            disabled={submitting}
          />
          {errors.mobile && <p className="mt-1 text-xs text-rose-600">{errors.mobile}</p>}
        </div>

        <div>
          <label
            htmlFor="interestedService"
            className="block text-sm font-medium text-slate-700 mb-1.5"
          >
            Interested Service <span className="text-rose-500">*</span>
          </label>
          <input
            id="interestedService"
            name="interestedService"
            type="text"
            value={formData.interestedService}
            onChange={handleChange}
            placeholder="e.g., Custom Web Application, Mobile App"
            className={inputBase}
            disabled={submitting}
          />
          {errors.interestedService && (
            <p className="mt-1 text-xs text-rose-600">{errors.interestedService}</p>
          )}
        </div>

        <div>
          <label htmlFor="source" className="block text-sm font-medium text-slate-700 mb-1.5">
            Lead Source
          </label>
          <select
            id="source"
            name="source"
            value={formData.source}
            onChange={handleChange}
            className={inputBase}
            disabled={submitting}
          >
            {LEAD_SOURCES.map((src) => (
              <option key={src} value={src}>
                {src}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="status" className="block text-sm font-medium text-slate-700 mb-1.5">
            Lead Status
          </label>
          <select
            id="status"
            name="status"
            value={formData.status}
            onChange={handleChange}
            className={inputBase}
            disabled={submitting}
          >
            {LEAD_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="estimatedBudget"
            className="block text-sm font-medium text-slate-700 mb-1.5"
          >
            Estimated Budget (INR)
          </label>
          <input
            id="estimatedBudget"
            name="estimatedBudget"
            type="number"
            min="0"
            step="0.01"
            value={formData.estimatedBudget}
            onChange={handleChange}
            placeholder="50000"
            className={inputBase}
            disabled={submitting}
          />
          {errors.estimatedBudget && (
            <p className="mt-1 text-xs text-rose-600">{errors.estimatedBudget}</p>
          )}
        </div>

        <div>
          <label htmlFor="followUpDate" className="block text-sm font-medium text-slate-700 mb-1.5">
            Follow-up Date
          </label>
          <input
            id="followUpDate"
            name="followUpDate"
            type="date"
            value={formData.followUpDate}
            onChange={handleChange}
            className={inputBase}
            disabled={submitting}
          />
        </div>

        <div>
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
          Description / Notes
        </label>
        <textarea
          id="description"
          name="description"
          rows={4}
          value={formData.description}
          onChange={handleChange}
          placeholder="Add project requirements, client notes, or next follow-up details..."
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
