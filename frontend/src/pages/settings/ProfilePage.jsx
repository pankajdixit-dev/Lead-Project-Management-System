import { useEffect, useState } from 'react';
import {
  Calendar,
  KeyRound,
  Loader2,
  Mail,
  Save,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useSettings } from '../../hooks/useSettings';
import AlertBanner from '../../components/common/AlertBanner';
import { formatDate } from '../../utils/formatters';

export default function ProfilePage() {
  const { user, isAdmin, updateProfile, changePassword } = useAuth();
  // Subscribe to settings dateFormat updates so Created On re-renders on date format changes
  useSettings();

  const [profileForm, setProfileForm] = useState({
    name: '',
    email: '',
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');

  useEffect(() => {
    if (!user) return;
    setProfileForm({
      name: user.name || '',
      email: user.email || '',
    });
  }, [user]);

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setProfileError('');
    setProfileSuccess('');

    if (!profileForm.name.trim()) {
      setProfileError('Name is required.');
      return;
    }
    if (!profileForm.email.trim()) {
      setProfileError('Email address is required.');
      return;
    }

    setProfileSaving(true);
    try {
      const res = await updateProfile({
        name: profileForm.name.trim(),
        email: profileForm.email.trim(),
      });
      setProfileSuccess(res.message || 'Admin profile updated successfully.');
    } catch (err) {
      setProfileError(err.response?.data?.message || 'Failed to update profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    if (!passwordForm.currentPassword) {
      setPasswordError('Current password is required.');
      return;
    }
    if (passwordForm.newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters long.');
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError('New password and confirm password do not match.');
      return;
    }

    setPasswordSaving(true);
    try {
      const res = await changePassword(passwordForm);
      setPasswordSuccess(
        res.message || 'Password updated successfully. Other older sessions have been signed out.'
      );
      setPasswordForm({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
    } catch (err) {
      setPasswordError(err.response?.data?.message || 'Failed to update password.');
    } finally {
      setPasswordSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      {/* Account Summary */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-center gap-4 pb-6 border-b border-slate-100">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-900 text-lg font-semibold text-white">
            {(user?.name || 'A')
              .split(' ')
              .map((part) => part[0])
              .join('')
              .slice(0, 2)
              .toUpperCase()}
          </div>
          <div>
            <h2 className="text-lg font-semibold text-slate-900">{user?.name}</h2>
            <span className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 border border-emerald-200">
              <ShieldCheck className="h-3.5 w-3.5" />
              {user?.role}
            </span>
          </div>
        </div>

        <dl className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <dt className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-slate-500">
              <User className="h-3.5 w-3.5" />
              Full Name
            </dt>
            <dd className="mt-1.5 text-sm font-medium text-slate-900">{user?.name}</dd>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <dt className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-slate-500">
              <Mail className="h-3.5 w-3.5" />
              Email Address
            </dt>
            <dd className="mt-1.5 text-sm font-medium text-slate-900">{user?.email}</dd>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <dt className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5" />
              Account ID
            </dt>
            <dd className="mt-1.5 text-sm font-medium text-slate-900">#{user?.id}</dd>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <dt className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-slate-500">
              <Calendar className="h-3.5 w-3.5" />
              Created On
            </dt>
            <dd className="mt-1.5 text-sm font-medium text-slate-900">
              {formatDate(user?.createdAt)}
            </dd>
          </div>
        </dl>
      </div>

      {/* Edit Admin Profile (Admin only) */}
      {isAdmin && (
        <form
          onSubmit={handleProfileSubmit}
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
        >
          <div className="border-b border-slate-100 pb-4">
            <h3 className="text-base font-semibold text-slate-900">Update Admin Profile</h3>
            <p className="text-xs text-slate-500">
              Update your administrator display name and login email address.
            </p>
          </div>

          {profileError && (
            <AlertBanner type="error" message={profileError} onClose={() => setProfileError('')} />
          )}
          {profileSuccess && (
            <AlertBanner
              type="success"
              message={profileSuccess}
              onClose={() => setProfileSuccess('')}
            />
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Full Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                maxLength={120}
                value={profileForm.name}
                onChange={(e) => setProfileForm((prev) => ({ ...prev, name: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Email Address <span className="text-rose-500">*</span>
              </label>
              <input
                type="email"
                maxLength={255}
                value={profileForm.email}
                onChange={(e) => setProfileForm((prev) => ({ ...prev, email: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                required
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={profileSaving}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
            >
              {profileSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>{profileSaving ? 'Updating...' : 'Save Profile'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Change Password */}
      <form
        onSubmit={handlePasswordSubmit}
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
      >
        <div className="border-b border-slate-100 pb-4">
          <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <KeyRound className="h-4 w-4 text-indigo-600" />
            Change Password
          </h3>
          <p className="text-xs text-slate-500">
            Updating your password keeps this active session signed in and invalidates all previous sessions.
          </p>
        </div>

        {passwordError && (
          <AlertBanner type="error" message={passwordError} onClose={() => setPasswordError('')} />
        )}
        {passwordSuccess && (
          <AlertBanner
            type="success"
            message={passwordSuccess}
            onClose={() => setPasswordSuccess('')}
          />
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Current Password <span className="text-rose-500">*</span>
            </label>
            <input
              type="password"
              value={passwordForm.currentPassword}
              onChange={(e) =>
                setPasswordForm((prev) => ({ ...prev, currentPassword: e.target.value }))
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              New Password (min 8 chars) <span className="text-rose-500">*</span>
            </label>
            <input
              type="password"
              minLength={8}
              maxLength={128}
              value={passwordForm.newPassword}
              onChange={(e) =>
                setPasswordForm((prev) => ({ ...prev, newPassword: e.target.value }))
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Confirm New Password <span className="text-rose-500">*</span>
            </label>
            <input
              type="password"
              minLength={8}
              maxLength={128}
              value={passwordForm.confirmPassword}
              onChange={(e) =>
                setPasswordForm((prev) => ({ ...prev, confirmPassword: e.target.value }))
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              required
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={passwordSaving}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
          >
            {passwordSaving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <KeyRound className="h-4 w-4" />
            )}
            <span>{passwordSaving ? 'Updating...' : 'Update Password'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
