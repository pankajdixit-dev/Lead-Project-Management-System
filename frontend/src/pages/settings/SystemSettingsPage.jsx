import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Building2,
  Calendar,
  Image as ImageIcon,
  IndianRupee,
  Loader2,
  Save,
  Settings,
  Sliders,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useSettings } from '../../hooks/useSettings';
import AlertBanner from '../../components/common/AlertBanner';
import ConfirmModal from '../../components/common/ConfirmModal';
import { formatDate, SUPPORTED_DATE_FORMATS } from '../../utils/formatters';

const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const PAGE_SIZE_OPTIONS = [10, 20, 25, 50];

const CATEGORY_TOGGLES = [
  {
    key: 'enableLeadUpcomingReminders',
    label: 'Upcoming Lead Follow-up Reminders',
    hint: 'Alert when active lead follow-ups fall within the upcoming reminder window.',
  },
  {
    key: 'enableLeadOverdueReminders',
    label: 'Overdue Lead Follow-up Alerts',
    hint: 'Alert when follow-up dates for active leads are past due.',
  },
  {
    key: 'enableProjectDeadlineReminders',
    label: 'Upcoming Project Deadline Reminders',
    hint: 'Alert when non-completed project deadlines approach within the window.',
  },
  {
    key: 'enableTaskUpcomingReminders',
    label: 'Upcoming Task Due Date Reminders',
    hint: 'Alert when non-completed project tasks approach their due date.',
  },
  {
    key: 'enableTaskOverdueReminders',
    label: 'Overdue Project Task Alerts',
    hint: 'Alert when non-completed project tasks pass their due date.',
  },
];

export default function SystemSettingsPage() {
  const { user } = useAuth();
  const isAdmin = String(user?.role || '').toUpperCase() === 'ADMIN';
  const { settings, settingsLoaded, logoUrl, updateSettings, uploadLogo, removeLogo } = useSettings();

  const logoInputRef = useRef(null);

  const [form, setForm] = useState({
    companyName: '',
    companyEmail: '',
    companyPhone: '',
    companyAddress: '',
    dateFormat: 'MMM DD, YYYY',
    notificationsEnabled: true,
    reminderWindowDays: 3,
    schedulerIntervalMinutes: 15,
    enableLeadUpcomingReminders: true,
    enableLeadOverdueReminders: true,
    enableProjectDeadlineReminders: true,
    enableTaskUpcomingReminders: true,
    enableTaskOverdueReminders: true,
    appTitle: 'LPMS Admin',
    defaultPageSize: 10,
  });

  const [saving, setSaving] = useState(false);
  const [logoUploading, setLogoUploading] = useState(false);
  const [logoRemoving, setLogoRemoving] = useState(false);
  const [removeLogoConfirmOpen, setRemoveLogoConfirmOpen] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!settingsLoaded || !settings) return;
    setForm({
      companyName: settings.companyName || '',
      companyEmail: settings.companyEmail || '',
      companyPhone: settings.companyPhone || '',
      companyAddress: settings.companyAddress || '',
      dateFormat: settings.dateFormat || 'MMM DD, YYYY',
      notificationsEnabled: Boolean(settings.notificationsEnabled),
      reminderWindowDays: settings.reminderWindowDays ?? 3,
      schedulerIntervalMinutes: settings.schedulerIntervalMinutes ?? 15,
      enableLeadUpcomingReminders: Boolean(settings.enableLeadUpcomingReminders),
      enableLeadOverdueReminders: Boolean(settings.enableLeadOverdueReminders),
      enableProjectDeadlineReminders: Boolean(settings.enableProjectDeadlineReminders),
      enableTaskUpcomingReminders: Boolean(settings.enableTaskUpcomingReminders),
      enableTaskOverdueReminders: Boolean(settings.enableTaskOverdueReminders),
      appTitle: settings.appTitle || 'LPMS Admin',
      defaultPageSize: settings.defaultPageSize ?? 10,
    });
  }, [settings, settingsLoaded]);

  const handleFieldChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleLogoFileChange = async (file) => {
    if (!file) return;
    setError('');
    setSuccess('');

    const ext = file.name.toLowerCase().split('.').pop();
    if (!['png', 'jpg', 'jpeg'].includes(ext)) {
      setError('Invalid logo file type. Only PNG, JPG, and JPEG images are allowed.');
      if (logoInputRef.current) logoInputRef.current.value = '';
      return;
    }

    if (file.size <= 0) {
      setError('Logo file is empty.');
      if (logoInputRef.current) logoInputRef.current.value = '';
      return;
    }

    if (file.size > MAX_LOGO_BYTES) {
      setError('Logo file size exceeds the 2 MB limit.');
      if (logoInputRef.current) logoInputRef.current.value = '';
      return;
    }

    setLogoUploading(true);
    try {
      const res = await uploadLogo(file);
      setSuccess(res.message || 'Company logo uploaded successfully.');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to upload company logo.');
    } finally {
      setLogoUploading(false);
      if (logoInputRef.current) logoInputRef.current.value = '';
    }
  };

  const handleConfirmRemoveLogo = async () => {
    setLogoRemoving(true);
    setError('');
    setSuccess('');
    try {
      const res = await removeLogo();
      setSuccess(res.message || 'Company logo removed successfully.');
      setRemoveLogoConfirmOpen(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to remove company logo.');
    } finally {
      setLogoRemoving(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!form.companyName.trim()) {
      setError('Company name is required.');
      return;
    }
    if (!form.appTitle.trim()) {
      setError('Application title is required.');
      return;
    }

    const windowDays = Number(form.reminderWindowDays);
    if (!Number.isInteger(windowDays) || windowDays < 1 || windowDays > 30) {
      setError('Reminder window days must be a whole number between 1 and 30.');
      return;
    }

    const intervalMinutes = Number(form.schedulerIntervalMinutes);
    if (!Number.isInteger(intervalMinutes) || intervalMinutes < 5 || intervalMinutes > 1440) {
      setError('Scheduler interval must be a whole number between 5 and 1440 minutes.');
      return;
    }

    setSaving(true);
    try {
      const res = await updateSettings({
        companyName: form.companyName.trim(),
        companyEmail: form.companyEmail.trim() || null,
        companyPhone: form.companyPhone.trim() || null,
        companyAddress: form.companyAddress.trim() || null,
        dateFormat: form.dateFormat,
        notificationsEnabled: form.notificationsEnabled,
        reminderWindowDays: windowDays,
        schedulerIntervalMinutes: intervalMinutes,
        enableLeadUpcomingReminders: form.enableLeadUpcomingReminders,
        enableLeadOverdueReminders: form.enableLeadOverdueReminders,
        enableProjectDeadlineReminders: form.enableProjectDeadlineReminders,
        enableTaskUpcomingReminders: form.enableTaskUpcomingReminders,
        enableTaskOverdueReminders: form.enableTaskOverdueReminders,
        appTitle: form.appTitle.trim(),
        defaultPageSize: Number(form.defaultPageSize),
      });
      setSuccess(res.message || 'System settings updated successfully.');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save system settings.');
    } finally {
      setSaving(false);
    }
  };

  if (!isAdmin) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
        Admin privileges are required to view or modify system settings.
      </div>
    );
  }

  if (!settingsLoaded) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white py-20 text-slate-500">
        <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
        <p className="mt-2 text-sm">Loading system settings...</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-5xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">System Settings &amp; Configuration</h2>
          <p className="mt-1 text-sm text-slate-500">
            Configure company profile, logo, display dates, notification scheduler preferences, and defaults.
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          <span>{saving ? 'Saving...' : 'Save Settings'}</span>
        </button>
      </div>

      {error && <AlertBanner type="error" message={error} onClose={() => setError('')} />}
      {success && <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />}

      {/* 1. Company Profile & Logo */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-5">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <Building2 className="h-5 w-5 text-indigo-600" />
          <div>
            <h3 className="text-base font-semibold text-slate-900">Company Profile &amp; Branding</h3>
            <p className="text-xs text-slate-500">
              Company details and private logo used in application branding.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <label className="block text-xs font-medium text-slate-700 mb-2">Company Logo</label>
            <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-slate-50 p-4 text-center">
              <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt="Company Logo"
                    className="h-full w-full object-contain p-1.5"
                  />
                ) : (
                  <ImageIcon className="h-8 w-8 text-slate-300" />
                )}
              </div>

              <p className="mt-3 text-xs text-slate-500">
                PNG, JPG or JPEG &middot; Max 2 MB
              </p>

              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  disabled={logoUploading || logoRemoving}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
                >
                  {logoUploading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Upload className="h-3.5 w-3.5" />
                  )}
                  <span>{logoUrl ? 'Replace Logo' : 'Upload Logo'}</span>
                </button>

                {settings.hasCompanyLogo && (
                  <button
                    type="button"
                    onClick={() => setRemoveLogoConfirmOpen(true)}
                    disabled={logoUploading || logoRemoving}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-60 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Remove</span>
                  </button>
                )}
              </div>

              <input
                ref={logoInputRef}
                type="file"
                accept=".png,.jpg,.jpeg"
                className="hidden"
                onChange={(e) => handleLogoFileChange(e.target.files?.[0])}
              />
            </div>
          </div>

          <div className="lg:col-span-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Company Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                maxLength={150}
                value={form.companyName}
                onChange={(e) => handleFieldChange('companyName', e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Contact Email
              </label>
              <input
                type="email"
                maxLength={255}
                value={form.companyEmail}
                onChange={(e) => handleFieldChange('companyEmail', e.target.value)}
                placeholder="contact@company.com"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Contact Number
              </label>
              <input
                type="text"
                maxLength={30}
                value={form.companyPhone}
                onChange={(e) => handleFieldChange('companyPhone', e.target.value)}
                placeholder="+91 9876543210"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Company Address
              </label>
              <textarea
                rows={3}
                maxLength={500}
                value={form.companyAddress}
                onChange={(e) => handleFieldChange('companyAddress', e.target.value)}
                placeholder="Registered office address..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Fixed Currency & Display Date Format */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
            <IndianRupee className="h-5 w-5 text-emerald-600" />
            <div>
              <h3 className="text-base font-semibold text-slate-900">Currency Configuration</h3>
              <p className="text-xs text-slate-500">System-wide financial display standard.</p>
            </div>
          </div>

          <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-emerald-950">
                Indian Rupee ({settings.currencyCode} &middot; {settings.currencySymbol})
              </span>
              <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                Fixed System Setting
              </span>
            </div>
            <p className="mt-2 text-xs text-emerald-800 leading-relaxed">
              Locale: <code className="font-semibold">{settings.currencyLocale}</code>. All existing
              Lead estimated budgets and Project budgets are stored directly in INR and never converted
              or modified.
            </p>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
            <Calendar className="h-5 w-5 text-indigo-600" />
            <div>
              <h3 className="text-base font-semibold text-slate-900">Date Display Format</h3>
              <p className="text-xs text-slate-500">
                Controls UI date formatting only; database and API ISO UTC dates remain unchanged.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Preferred Display Format
            </label>
            <select
              value={form.dateFormat}
              onChange={(e) => handleFieldChange('dateFormat', e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            >
              {SUPPORTED_DATE_FORMATS.map((fmt) => (
                <option key={fmt} value={fmt}>
                  {fmt} (e.g. {formatDate(new Date(), fmt)})
                </option>
              ))}
            </select>
            <p className="mt-2 text-xs text-slate-500">
              Preview: <span className="font-semibold text-slate-800">{formatDate(new Date(), form.dateFormat)}</span>
            </p>
          </div>
        </section>
      </div>

      {/* 3. Notification Preferences */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <Bell className="h-5 w-5 text-amber-600" />
            <div>
              <h3 className="text-base font-semibold text-slate-900">Notification &amp; Reminder Preferences</h3>
              <p className="text-xs text-slate-500">
                Disabling reminders prevents creating future alerts while keeping existing notification history intact.
              </p>
            </div>
          </div>

          <label className="inline-flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-medium text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={form.notificationsEnabled}
              onChange={(e) => handleFieldChange('notificationsEnabled', e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600"
            />
            <span>Enable Automated Reminders</span>
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Upcoming Reminder Window (1–30 days)
            </label>
            <input
              type="number"
              min={1}
              max={30}
              value={form.reminderWindowDays}
              onChange={(e) => handleFieldChange('reminderWindowDays', e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Scheduler Interval (5–1440 minutes)
            </label>
            <input
              type="number"
              min={5}
              max={1440}
              value={form.schedulerIntervalMinutes}
              onChange={(e) => handleFieldChange('schedulerIntervalMinutes', e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {CATEGORY_TOGGLES.map((item) => (
            <label
              key={item.key}
              className={`flex items-start gap-3 rounded-lg border p-3.5 transition-colors cursor-pointer ${
                form[item.key]
                  ? 'border-indigo-200 bg-indigo-50/40'
                  : 'border-slate-200 bg-slate-50/50'
              }`}
            >
              <input
                type="checkbox"
                checked={form[item.key]}
                onChange={(e) => handleFieldChange(item.key, e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              <div>
                <p className="text-sm font-medium text-slate-900">{item.label}</p>
                <p className="mt-0.5 text-xs text-slate-500">{item.hint}</p>
              </div>
            </label>
          ))}
        </div>
      </section>

      {/* 4. General Application Settings */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <Sliders className="h-5 w-5 text-slate-700" />
          <div>
            <h3 className="text-base font-semibold text-slate-900">General Application Settings</h3>
            <p className="text-xs text-slate-500">Sidebar branding title and default table page size.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Application Display Title <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              maxLength={80}
              value={form.appTitle}
              onChange={(e) => handleFieldChange('appTitle', e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Default Table Page Size
            </label>
            <select
              value={form.defaultPageSize}
              onChange={(e) => handleFieldChange('defaultPageSize', Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            >
              {PAGE_SIZE_OPTIONS.map((size) => (
                <option key={size} value={size}>
                  {size} rows per page
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-6 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Settings className="h-4 w-4" />}
          <span>{saving ? 'Saving Settings...' : 'Save All Changes'}</span>
        </button>
      </div>

      <ConfirmModal
        isOpen={removeLogoConfirmOpen}
        title="Remove Company Logo"
        message="Are you sure you want to remove the uploaded company logo?"
        confirmLabel="Remove Logo"
        loading={logoRemoving}
        onConfirm={handleConfirmRemoveLogo}
        onCancel={() => !logoRemoving && setRemoveLogoConfirmOpen(false)}
      />
    </form>
  );
}
