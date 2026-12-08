import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Download, Loader2, Plus, RotateCcw, Search, Upload, Users } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useEmployeeOptions } from '../../hooks/useEmployeeOptions';
import { useSettings } from '../../hooks/useSettings';
import leadService from '../../services/leadService';
import { LEAD_SOURCES, LEAD_STATUSES } from '../../utils/formatters';
import AlertBanner from '../../components/common/AlertBanner';
import ConfirmModal from '../../components/common/ConfirmModal';
import ExcelImportModal from '../../components/common/ExcelImportModal';
import Pagination from '../../components/common/Pagination';
import LeadTable from '../../components/tables/LeadTable';

export default function LeadsListPage() {
  const { isAdmin, hasPermission } = useAuth();
  const { employees } = useEmployeeOptions();
  const { settings, settingsLoaded } = useSettings();
  const pageSize = settings?.defaultPageSize || 10;
  const canCreateLeads = hasPermission('canCreateLeads');
  const canExportData = hasPermission('canExportData');
  const location = useLocation();
  const navigate = useNavigate();

  const [leads, setLeads] = useState([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
  });

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState(location.state?.successMessage || '');

  const [leadToDelete, setLeadToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);

  useEffect(() => {
    if (location.state?.successMessage) {
      setSuccessMessage(location.state.successMessage);
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location, navigate]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchLeads = useCallback(async () => {
    if (!settingsLoaded) return;
    setLoading(true);
    setError('');
    try {
      const response = await leadService.getLeads({
        search: debouncedSearch || undefined,
        status: statusFilter || undefined,
        source: sourceFilter || undefined,
        assignedToId: isAdmin && assigneeFilter ? assigneeFilter : undefined,
        sortBy,
        sortOrder,
        page,
        limit: pageSize,
      });
      setLeads(response.data?.leads || []);
      setPagination(
        response.data?.pagination || { total: 0, page: 1, limit: pageSize, totalPages: 1 }
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load leads.');
    } finally {
      setLoading(false);
    }
  }, [
    debouncedSearch,
    statusFilter,
    sourceFilter,
    assigneeFilter,
    isAdmin,
    sortBy,
    sortOrder,
    page,
    pageSize,
    settingsLoaded,
  ]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  const handleResetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setStatusFilter('');
    setSourceFilter('');
    setAssigneeFilter('');
    setSortBy('createdAt');
    setSortOrder('desc');
    setPage(1);
  };

  const handleConfirmDelete = async () => {
    if (!leadToDelete) return;
    setDeleting(true);
    setError('');
    try {
      await leadService.deleteLead(leadToDelete.id);
      setSuccessMessage(`Lead "${leadToDelete.leadName}" deleted successfully.`);
      setLeadToDelete(null);
      if (leads.length === 1 && page > 1) {
        setPage((p) => p - 1);
      } else {
        fetchLeads();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete lead.');
      setLeadToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleExportExcel = async () => {
    setError('');
    setExporting(true);
    try {
      const blob = await leadService.exportLeads({
        search: debouncedSearch || undefined,
        status: statusFilter || undefined,
        source: sourceFilter || undefined,
        assignedToId: isAdmin && assigneeFilter ? assigneeFilter : undefined,
        sortBy,
        sortOrder,
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `leads-export-${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      let msg = err.response?.data?.message || 'Failed to export leads to Excel.';
      if (err.response?.data instanceof Blob) {
        try {
          const parsed = JSON.parse(await err.response.data.text());
          if (parsed?.message) msg = parsed.message;
        } catch {
          // keep fallback message
        }
      }
      setError(msg);
    } finally {
      setExporting(false);
    }
  };

  const hasActiveFilters = Boolean(
    searchInput || statusFilter || sourceFilter || (isAdmin && assigneeFilter)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Lead Pipeline</h2>
          <p className="mt-1 text-sm text-slate-500">
            Manage incoming business leads, follow-up dates, and lead statuses.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canExportData && (
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={exporting}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
            >
              {exporting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              <span>{exporting ? 'Exporting...' : 'Export Excel'}</span>
            </button>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={() => setImportModalOpen(true)}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Upload className="h-4 w-4" />
              <span>Import Excel</span>
            </button>
          )}
          {canCreateLeads && (
            <Link
              to="/leads/new"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 transition-colors"
            >
              <Plus className="h-4 w-4" />
              <span>Add Lead</span>
            </Link>
          )}
        </div>
      </div>

      {successMessage && (
        <AlertBanner
          type="success"
          message={successMessage}
          onClose={() => setSuccessMessage('')}
        />
      )}

      {error && <AlertBanner type="error" message={error} onClose={() => setError('')} />}

      <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 p-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className={isAdmin ? 'relative md:col-span-3' : 'relative md:col-span-4'}>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search name, company, email, phone..."
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              />
            </div>

            <div className="md:col-span-2">
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by status"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-slate-900 focus:outline-none"
              >
                <option value="">All Statuses</option>
                {LEAD_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                value={sourceFilter}
                onChange={(e) => {
                  setSourceFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by source"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-slate-900 focus:outline-none"
              >
                <option value="">All Sources</option>
                {LEAD_SOURCES.map((source) => (
                  <option key={source} value={source}>
                    {source}
                  </option>
                ))}
              </select>
            </div>

            {isAdmin && (
              <div className="md:col-span-2">
                <select
                  value={assigneeFilter}
                  onChange={(e) => {
                    setAssigneeFilter(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Filter by assignee"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-slate-900 focus:outline-none"
                >
                  <option value="">All Assignees</option>
                  <option value="unassigned">Unassigned</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={String(emp.id)}>
                      {emp.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="md:col-span-2">
              <select
                value={`${sortBy}:${sortOrder}`}
                onChange={(e) => {
                  const [nextField, nextOrder] = e.target.value.split(':');
                  setSortBy(nextField);
                  setSortOrder(nextOrder);
                  setPage(1);
                }}
                aria-label="Sort leads"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-slate-900 focus:outline-none"
              >
                <option value="createdAt:desc">Newest First</option>
                <option value="createdAt:asc">Oldest First</option>
                <option value="followUpDate:asc">Follow-up (Earliest)</option>
                <option value="followUpDate:desc">Follow-up (Latest)</option>
                <option value="leadName:asc">Name (A–Z)</option>
              </select>
            </div>

            <div className={isAdmin ? 'md:col-span-1 flex justify-end' : 'md:col-span-2 flex justify-end'}>
              <button
                type="button"
                onClick={handleResetFilters}
                disabled={!hasActiveFilters && sortBy === 'createdAt' && sortOrder === 'desc'}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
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
            <p className="text-sm">Loading leads...</p>
          </div>
        ) : leads.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
              <Users className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-sm font-semibold text-slate-900">
              {hasActiveFilters ? 'No matching leads found' : 'No leads added yet'}
            </h3>
            <p className="mt-1 text-sm text-slate-500 max-w-sm">
              {hasActiveFilters
                ? 'Try clearing or adjusting your search query and filters.'
                : 'Start building your business pipeline by adding your first lead.'}
            </p>
            {!hasActiveFilters && canCreateLeads && (
              <Link
                to="/leads/new"
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
              >
                <Plus className="h-4 w-4" />
                <span>Add First Lead</span>
              </Link>
            )}
          </div>
        ) : (
          <>
            <LeadTable leads={leads} onDeleteClick={setLeadToDelete} />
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

      <ConfirmModal
        isOpen={Boolean(leadToDelete)}
        title="Delete Lead"
        message={
          leadToDelete
            ? `Are you sure you want to delete "${leadToDelete.leadName}"? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete Lead"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => !deleting && setLeadToDelete(null)}
      />

      {isAdmin && (
        <ExcelImportModal
          isOpen={importModalOpen}
          entityType="leads"
          onClose={() => setImportModalOpen(false)}
          onImportSuccess={(message) => {
            setImportModalOpen(false);
            setSuccessMessage(message);
            if (page !== 1) {
              setPage(1);
            } else {
              fetchLeads();
            }
          }}
        />
      )}
    </div>
  );
}
