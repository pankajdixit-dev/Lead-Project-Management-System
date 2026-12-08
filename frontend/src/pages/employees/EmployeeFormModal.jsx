import { useEffect, useState } from 'react';
import { Loader2, Shield, UserPlus, X } from 'lucide-react';
import AlertBanner from '../../components/common/AlertBanner';

export const EMPLOYEE_PERMISSION_ITEMS = [
  { key: 'canCreateLeads', label: 'Create Leads', hint: 'Allow adding new leads (auto-assigned to self).' },
  { key: 'canEditLeads', label: 'Edit Assigned Leads', hint: 'Allow editing details/status of assigned leads.' },
  { key: 'canDeleteLeads', label: 'Delete Assigned Leads', hint: 'Allow deleting leads assigned to them.' },
  { key: 'canConvertLeads', label: 'Convert Leads to Projects', hint: 'Allow converting assigned leads.' },
  { key: 'canCreateProjects', label: 'Create Projects', hint: 'Allow creating new projects.' },
  { key: 'canEditProjects', label: 'Edit Assigned Projects', hint: 'Allow updating status/progress on assigned projects.' },
  { key: 'canDeleteProjects', label: 'Delete Assigned Projects', hint: 'Allow deleting projects assigned to them.' },
  { key: 'canManageTasks', label: 'Manage Project Tasks', hint: 'Create, edit, and update tasks in assigned projects.' },
  { key: 'canManageActivities', label: 'Manage Lead Activities', hint: 'Log calls, meetings, notes, and follow-ups.' },
  { key: 'canUploadAttachments', label: 'Upload Attachments', hint: 'Upload files to assigned leads and projects.' },
  { key: 'canDeleteAttachments', label: 'Delete Attachments', hint: 'Remove attachments from assigned records.' },
  { key: 'canExportData', label: 'Export Assigned Excel Data', hint: 'Export assigned leads/projects to Excel.' },
];

const DEFAULT_PERMISSIONS = {
  canCreateLeads: true,
  canEditLeads: true,
  canDeleteLeads: false,
  canConvertLeads: false,
  canCreateProjects: false,
  canEditProjects: true,
  canDeleteProjects: false,
  canManageTasks: true,
  canManageActivities: true,
  canUploadAttachments: true,
  canDeleteAttachments: false,
  canExportData: false,
};

export default function EmployeeFormModal({
  isOpen,
  employee = null,
  submitting = false,
  serverError = '',
  onSubmit,
  onClose,
}) {
  const isEdit = Boolean(employee);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [designation, setDesignation] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [permissions, setPermissions] = useState(DEFAULT_PERMISSIONS);
  const [localError, setLocalError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setLocalError('');
    if (employee) {
      setName(employee.name || '');
      setEmail(employee.email || '');
      setPhone(employee.phone || '');
      setDesignation(employee.designation || '');
      setPassword('');
      setConfirmPassword('');
      setIsActive(Boolean(employee.isActive));
      setPermissions({ ...DEFAULT_PERMISSIONS, ...(employee.permissions || {}) });
    } else {
      setName('');
      setEmail('');
      setPhone('');
      setDesignation('');
      setPassword('');
      setConfirmPassword('');
      setIsActive(true);
      setPermissions(DEFAULT_PERMISSIONS);
    }
  }, [employee, isOpen]);

  if (!isOpen) return null;

  const togglePermission = (key) => {
    setPermissions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setLocalError('');

    if (!name.trim()) {
      setLocalError('Employee name is required.');
      return;
    }
    if (!email.trim()) {
      setLocalError('Login email address is required.');
      return;
    }

    if (!isEdit) {
      if (password.length < 8) {
        setLocalError('Password must be at least 8 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setLocalError('Password and confirm password do not match.');
        return;
      }
    }

    const payload = {
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim() || null,
      designation: designation.trim() || null,
      permissions,
      ...(!isEdit ? { password, isActive } : {}),
    };

    onSubmit(payload);
  };

  const displayError = localError || serverError;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="employee-modal-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <UserPlus className="h-5 w-5" />
            </div>
            <div>
              <h3 id="employee-modal-title" className="text-base font-semibold text-slate-900">
                {isEdit ? `Edit Employee: ${employee.name}` : 'Create New Employee Account'}
              </h3>
              <p className="text-xs text-slate-500">
                Role is strictly EMPLOYEE. Configure login credentials and module permissions below.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {displayError && (
            <AlertBanner type="error" message={displayError} onClose={() => setLocalError('')} />
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Full Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Rahul Verma"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Login Email Address <span className="text-rose-500">*</span>
              </label>
              <input
                type="email"
                maxLength={255}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="rahul@company.com"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Phone Number</label>
              <input
                type="text"
                maxLength={30}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 9876543210"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Designation</label>
              <input
                type="text"
                maxLength={100}
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                placeholder="e.g. Sales Executive / Developer"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            {!isEdit && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Initial Password (min 8 chars) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="password"
                    minLength={8}
                    maxLength={128}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Confirm Password <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="password"
                    minLength={8}
                    maxLength={128}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    required
                  />
                </div>
              </>
            )}
          </div>

          <div className="space-y-3 border-t border-slate-200 pt-5">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-indigo-600" />
              <h4 className="text-sm font-semibold text-slate-900">Employee Permissions</h4>
            </div>
            <p className="text-xs text-slate-500">
              All enabled actions are enforced by the backend and scoped only to records assigned to this employee.
            </p>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {EMPLOYEE_PERMISSION_ITEMS.map((item) => (
                <label
                  key={item.key}
                  className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer transition-colors ${
                    permissions[item.key]
                      ? 'border-indigo-200 bg-indigo-50/40'
                      : 'border-slate-200 bg-slate-50/40'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={Boolean(permissions[item.key])}
                    onChange={() => togglePermission(item.key)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600"
                  />
                  <div>
                    <p className="text-xs font-semibold text-slate-900">{item.label}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">{item.hint}</p>
                  </div>
                </label>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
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
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{isEdit ? 'Save Changes' : 'Create Employee'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
