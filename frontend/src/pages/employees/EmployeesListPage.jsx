import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  KeyRound,
  Loader2,
  Pencil,
  Power,
  RotateCcw,
  Search,
  UserCheck,
  UserPlus,
  Users,
  UserX,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useSettings } from '../../hooks/useSettings';
import employeeService from '../../services/employeeService';
import AlertBanner from '../../components/common/AlertBanner';
import ConfirmModal from '../../components/common/ConfirmModal';
import Pagination from '../../components/common/Pagination';
import StatCard from '../../components/dashboard/StatCard';
import { formatDate } from '../../utils/formatters';
import EmployeeFormModal, { EMPLOYEE_PERMISSION_ITEMS } from './EmployeeFormModal';
import EmployeeResetPasswordModal from './EmployeeResetPasswordModal';

export default function EmployeesListPage() {
  const { isAdmin } = useAuth();
  const { settings, settingsLoaded } = useSettings();
  const pageSize = settings?.defaultPageSize || 10;

  const [employees, setEmployees] = useState([]);
  const [summary, setSummary] = useState({
    totalEmployees: 0,
    activeEmployees: 0,
    inactiveEmployees: 0,
  });
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
  });

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const [resetTarget, setResetTarget] = useState(null);
  const [resetSubmitting, setResetSubmitting] = useState(false);
  const [resetError, setResetError] = useState('');

  const [statusTarget, setStatusTarget] = useState(null);
  const [statusUpdating, setStatusUpdating] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchEmployees = useCallback(async () => {
    if (!isAdmin || !settingsLoaded) return;
    setLoading(true);
    setError('');
    try {
      const res = await employeeService.getEmployees({
        search: debouncedSearch || undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
        page,
        limit: pageSize,
      });
      setEmployees(res.data?.employees || []);
      if (res.data?.summary) {
        setSummary(res.data.summary);
      }
      setPagination(
        res.data?.pagination || { total: 0, page: 1, limit: pageSize, totalPages: 1 }
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load employees.');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, isAdmin, page, pageSize, settingsLoaded, statusFilter]);

  useEffect(() => {
    fetchEmployees();
  }, [fetchEmployees]);

  const handleOpenCreate = () => {
    setEditingEmployee(null);
    setFormError('');
    setFormOpen(true);
  };

  const handleOpenEdit = (emp) => {
    setEditingEmployee(emp);
    setFormError('');
    setFormOpen(true);
  };

  const handleFormSubmit = async (payload) => {
    setFormSubmitting(true);
    setFormError('');
    try {
      if (editingEmployee) {
        const res = await employeeService.updateEmployee(editingEmployee.id, payload);
        setSuccessMessage(res.message || `Updated "${editingEmployee.name}".`);
      } else {
        const res = await employeeService.createEmployee(payload);
        setSuccessMessage(res.message || 'Employee account created successfully.');
      }
      setFormOpen(false);
      setEditingEmployee(null);
      fetchEmployees();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to save employee account.');
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleResetPasswordSubmit = async (payload) => {
    if (!resetTarget) return;
    setResetSubmitting(true);
    setResetError('');
    try {
      const res = await employeeService.resetEmployeePassword(resetTarget.id, payload);
      setSuccessMessage(res.message || `Password reset for "${resetTarget.name}".`);
      setResetTarget(null);
    } catch (err) {
      setResetError(err.response?.data?.message || 'Failed to reset employee password.');
    } finally {
      setResetSubmitting(false);
    }
  };

  const handleConfirmStatusChange = async () => {
    if (!statusTarget) return;
    setStatusUpdating(true);
    setError('');
    try {
      const nextActive = !statusTarget.isActive;
      const res = await employeeService.updateEmployeeStatus(statusTarget.id, nextActive);
      setSuccessMessage(res.message || 'Employee status updated.');
      setStatusTarget(null);
      fetchEmployees();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update employee status.');
      setStatusTarget(null);
    } finally {
      setStatusUpdating(false);
    }
  };

  const countEnabledPermissions = (perms = {}) =>
    EMPLOYEE_PERMISSION_ITEMS.filter((item) => Boolean(perms[item.key])).length;

  if (!isAdmin) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
        Admin privileges are required to manage employee accounts.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Employee Management</h2>
          <p className="mt-1 text-sm text-slate-500">
            Create employee logins, control module permissions, and activate or deactivate access.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenCreate}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 cursor-pointer"
        >
          <UserPlus className="h-4 w-4" />
          <span>Add Employee</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Total Employees"
          value={summary.totalEmployees}
          icon={Users}
          iconClassName="bg-slate-100 text-slate-700"
        />
        <StatCard
          label="Active Accounts"
          value={summary.activeEmployees}
          icon={UserCheck}
          iconClassName="bg-emerald-50 text-emerald-600"
        />
        <StatCard
          label="Inactive Accounts"
          value={summary.inactiveEmployees}
          icon={UserX}
          iconClassName="bg-rose-50 text-rose-600"
        />
      </div>

      {successMessage && (
        <AlertBanner type="success" message={successMessage} onClose={() => setSuccessMessage('')} />
      )}
      {error && <AlertBanner type="error" message={error} onClose={() => setError('')} />}

      <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="relative sm:col-span-6">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search name, email, phone, or designation..."
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-4">
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter employees by status"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-slate-900 focus:outline-none"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active Only</option>
                <option value="inactive">Inactive Only</option>
              </select>
            </div>

            <div className="sm:col-span-2 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setDebouncedSearch('');
                  setStatusFilter('all');
                  setPage(1);
                }}
                disabled={!searchInput && statusFilter === 'all'}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-16 text-slate-500 gap-3">
            <Loader2 className="h-6 w-6 animate-spin text-slate-900" />
            <p className="text-sm">Loading employee accounts...</p>
          </div>
        ) : employees.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
              <Users className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-sm font-semibold text-slate-900">
              {searchInput || statusFilter !== 'all'
                ? 'No matching employees found'
                : 'No employee accounts created yet'}
            </h3>
            <p className="mt-1 text-sm text-slate-500 max-w-sm">
              {searchInput || statusFilter !== 'all'
                ? 'Try clearing your search query or status filter.'
                : 'Create individual employee logins with role-based permissions to delegate leads and projects.'}
            </p>
            {!searchInput && statusFilter === 'all' && (
              <button
                type="button"
                onClick={handleOpenCreate}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 cursor-pointer"
              >
                <UserPlus className="h-4 w-4" />
                <span>Create First Employee</span>
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Employee</th>
                    <th className="px-4 py-3">Contact</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Permissions</th>
                    <th className="px-4 py-3">Assigned</th>
                    <th className="px-4 py-3">Created</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {employees.map((emp) => (
                    <tr key={emp.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-slate-900">{emp.name}</div>
                        <div className="text-xs text-slate-500">
                          {emp.employeeCode}
                          {emp.designation ? ` · ${emp.designation}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <div className="text-slate-900">{emp.email}</div>
                        <div className="text-slate-500 mt-0.5">{emp.phone || '—'}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        {emp.isActive ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="h-3 w-3" />
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700 border border-rose-200">
                            <UserX className="h-3 w-3" />
                            Inactive
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-700">
                        {countEnabledPermissions(emp.permissions)} / {EMPLOYEE_PERMISSION_ITEMS.length} enabled
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        Leads: {emp.assignmentCounts?.assignedLeads ?? 0} &middot; Projects:{' '}
                        {emp.assignmentCounts?.assignedProjects ?? 0}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-500">
                        {formatDate(emp.createdAt)}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(emp)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                            title="Edit employee & permissions"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setResetTarget(emp);
                              setResetError('');
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                            title="Reset password"
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                            <span>Password</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setStatusTarget(emp)}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                              emp.isActive
                                ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            }`}
                          >
                            <Power className="h-3.5 w-3.5" />
                            <span>{emp.isActive ? 'Deactivate' : 'Reactivate'}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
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

      <EmployeeFormModal
        isOpen={formOpen}
        employee={editingEmployee}
        submitting={formSubmitting}
        serverError={formError}
        onSubmit={handleFormSubmit}
        onClose={() => !formSubmitting && setFormOpen(false)}
      />

      <EmployeeResetPasswordModal
        isOpen={Boolean(resetTarget)}
        employee={resetTarget}
        submitting={resetSubmitting}
        serverError={resetError}
        onSubmit={handleResetPasswordSubmit}
        onClose={() => !resetSubmitting && setResetTarget(null)}
      />

      <ConfirmModal
        isOpen={Boolean(statusTarget)}
        title={statusTarget?.isActive ? 'Deactivate Employee Account' : 'Reactivate Employee Account'}
        message={
          statusTarget?.isActive
            ? `Deactivating "${statusTarget.name}" will immediately revoke all active sessions and prevent login. Existing records remain preserved.`
            : `Reactivating "${statusTarget?.name}" will allow this employee to sign in again.`
        }
        confirmLabel={statusTarget?.isActive ? 'Deactivate' : 'Reactivate'}
        loading={statusUpdating}
        onConfirm={handleConfirmStatusChange}
        onCancel={() => !statusUpdating && setStatusTarget(null)}
      />
    </div>
  );
}
