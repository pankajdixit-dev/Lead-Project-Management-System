import { useEffect, useState } from 'react';
import { CalendarPlus, Loader2, Save, X } from 'lucide-react';
import { ACTIVITY_TYPES, toDateTimeLocalValue } from '../../utils/formatters';
import AlertBanner from '../common/AlertBanner';

export default function LeadActivityModal({
  isOpen,
  initialData = null,
  submitting = false,
  apiError = '',
  onSubmit,
  onClose,
}) {
  const isEdit = Boolean(initialData?.id);

  const [formData, setFormData] = useState({
    type: 'CALL',
    title: '',
    description: '',
    activityDate: '',
    nextFollowUpDate: '',
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    if (initialData) {
      setFormData({
        type: initialData.type || 'CALL',
        title: initialData.title || '',
        description: initialData.description || '',
        activityDate: toDateTimeLocalValue(initialData.activityDate),
        nextFollowUpDate: toDateTimeLocalValue(initialData.nextFollowUpDate),
      });
    } else {
      setFormData({
        type: 'CALL',
        title: '',
        description: '',
        activityDate: toDateTimeLocalValue(new Date()),
        nextFollowUpDate: '',
      });
    }
  }, [isOpen, initialData]);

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
    if (!formData.type) {
      nextErrors.type = 'Activity type is required.';
    }
    if (!formData.title.trim()) {
      nextErrors.title = 'Activity title is required.';
    }
    if (!formData.activityDate) {
      nextErrors.activityDate = 'Activity date and time is required.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    onSubmit({
      type: formData.type,
      title: formData.title.trim(),
      description: formData.description.trim() || null,
      activityDate: new Date(formData.activityDate).toISOString(),
      nextFollowUpDate: formData.nextFollowUpDate
        ? new Date(formData.nextFollowUpDate).toISOString()
        : null,
    });
  };

  const inputBase =
    'w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 disabled:bg-slate-50';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl my-8">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-800">
              <CalendarPlus className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                {isEdit ? 'Edit Activity' : 'Log Follow-up Activity'}
              </h3>
              <p className="text-xs text-slate-500">
                Record interactions and optionally schedule the next follow-up.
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="activity-type" className="block text-sm font-medium text-slate-700 mb-1">
                Activity Type <span className="text-rose-500">*</span>
              </label>
              <select
                id="activity-type"
                name="type"
                value={formData.type}
                onChange={handleChange}
                className={inputBase}
                disabled={submitting}
              >
                {ACTIVITY_TYPES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
              {errors.type && <p className="mt-1 text-xs text-rose-600">{errors.type}</p>}
            </div>

            <div>
              <label
                htmlFor="activity-date"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Activity Date & Time <span className="text-rose-500">*</span>
              </label>
              <input
                id="activity-date"
                name="activityDate"
                type="datetime-local"
                value={formData.activityDate}
                onChange={handleChange}
                className={inputBase}
                disabled={submitting}
              />
              {errors.activityDate && (
                <p className="mt-1 text-xs text-rose-600">{errors.activityDate}</p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="activity-title" className="block text-sm font-medium text-slate-700 mb-1">
              Activity Title <span className="text-rose-500">*</span>
            </label>
            <input
              id="activity-title"
              name="title"
              type="text"
              value={formData.title}
              onChange={handleChange}
              placeholder="e.g., Discovery call about project scope"
              className={inputBase}
              disabled={submitting}
            />
            {errors.title && <p className="mt-1 text-xs text-rose-600">{errors.title}</p>}
          </div>

          <div>
            <label
              htmlFor="activity-nextFollowUpDate"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Next Follow-up Date & Time (Optional)
            </label>
            <input
              id="activity-nextFollowUpDate"
              name="nextFollowUpDate"
              type="datetime-local"
              value={formData.nextFollowUpDate}
              onChange={handleChange}
              className={inputBase}
              disabled={submitting}
            />
            <p className="mt-1 text-xs text-slate-500">
              Setting a next follow-up date automatically updates this lead&apos;s scheduled follow-up.
            </p>
          </div>

          <div>
            <label
              htmlFor="activity-description"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Notes / Description
            </label>
            <textarea
              id="activity-description"
              name="description"
              rows={3}
              value={formData.description}
              onChange={handleChange}
              placeholder="Summarize key discussion points, client feedback, or action items..."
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
                  <span>{isEdit ? 'Update Activity' : 'Save Activity'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
