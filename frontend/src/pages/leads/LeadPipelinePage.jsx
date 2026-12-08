import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Kanban, Loader2, Plus, RefreshCw, RotateCcw, Search } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useEmployeeOptions } from '../../hooks/useEmployeeOptions';
import leadService from '../../services/leadService';
import { LEAD_SOURCES, LEAD_STATUSES } from '../../utils/formatters';
import AlertBanner from '../../components/common/AlertBanner';
import LeadPipelineColumn from '../../components/leads/LeadPipelineColumn';

export default function LeadPipelinePage() {
  const { isAdmin, hasPermission } = useAuth();
  const { employees } = useEmployeeOptions();
  const canCreateLeads = hasPermission('canCreateLeads');
  const canEditLeads = hasPermission('canEditLeads');

  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState('');

  const [draggingLeadId, setDraggingLeadId] = useState(null);
  const [dragOverStatus, setDragOverStatus] = useState(null);
  const [updatingLeadId, setUpdatingLeadId] = useState(null);

  const fetchAllLeads = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError('');

    try {
      const assignedParam = isAdmin && assigneeFilter ? assigneeFilter : undefined;
      const firstResponse = await leadService.getLeads({
        page: 1,
        limit: 100,
        assignedToId: assignedParam,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });

      const firstPageLeads = firstResponse.data?.leads || [];
      const totalPages = firstResponse.data?.pagination?.totalPages || 1;

      if (totalPages <= 1) {
        setLeads(firstPageLeads);
      } else {
        const remainingRequests = [];
        for (let p = 2; p <= totalPages; p += 1) {
          remainingRequests.push(
            leadService.getLeads({
              page: p,
              limit: 100,
              assignedToId: assignedParam,
              sortBy: 'createdAt',
              sortOrder: 'desc',
            })
          );
        }
        const remainingResponses = await Promise.all(remainingRequests);
        const allLeads = [
          ...firstPageLeads,
          ...remainingResponses.flatMap((res) => res.data?.leads || []),
        ];
        setLeads(allLeads);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load lead pipeline.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isAdmin, assigneeFilter]);

  useEffect(() => {
    fetchAllLeads(false);
  }, [fetchAllLeads]);

  const filteredLeads = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();
    return leads.filter((lead) => {
      if (sourceFilter && lead.source !== sourceFilter) return false;
      if (!term) return true;
      return (
        lead.leadName?.toLowerCase().includes(term) ||
        lead.companyName?.toLowerCase().includes(term) ||
        lead.mobile?.toLowerCase().includes(term) ||
        lead.email?.toLowerCase().includes(term) ||
        lead.interestedService?.toLowerCase().includes(term)
      );
    });
  }, [leads, searchQuery, sourceFilter]);

  const leadsByStatus = useMemo(() => {
    const grouped = Object.fromEntries(LEAD_STATUSES.map((status) => [status, []]));
    for (const lead of filteredLeads) {
      if (grouped[lead.status]) {
        grouped[lead.status].push(lead);
      } else {
        grouped.New.push(lead);
      }
    }
    return grouped;
  }, [filteredLeads]);

  const moveLeadToStatus = useCallback(
    async (lead, targetStatus) => {
      if (!lead || !LEAD_STATUSES.includes(targetStatus)) return;
      if (lead.status === targetStatus || updatingLeadId === lead.id) return;

      const previousStatus = lead.status;
      setError('');
      setSuccessMessage('');
      setUpdatingLeadId(lead.id);

      // Optimistic UI update
      setLeads((prev) =>
        prev.map((item) => (item.id === lead.id ? { ...item, status: targetStatus } : item))
      );

      try {
        const response = await leadService.updateLead(lead.id, { status: targetStatus });
        const updatedLead = response.data?.lead;
        if (updatedLead) {
          setLeads((prev) =>
            prev.map((item) => (item.id === lead.id ? updatedLead : item))
          );
        }
        setSuccessMessage(`Moved "${lead.leadName}" from ${previousStatus} to ${targetStatus}.`);
      } catch (err) {
        // Roll back to previous status on API failure
        setLeads((prev) =>
          prev.map((item) => (item.id === lead.id ? { ...item, status: previousStatus } : item))
        );
        setError(
          err.response?.data?.message ||
            `Failed to move "${lead.leadName}" to ${targetStatus}. Reverted to ${previousStatus}.`
        );
      } finally {
        setUpdatingLeadId(null);
      }
    },
    [updatingLeadId]
  );

  const handleDragStart = (e, lead) => {
    setDraggingLeadId(lead.id);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(lead.id));
  };

  const handleDragEnd = () => {
    setDraggingLeadId(null);
    setDragOverStatus(null);
  };

  const handleDragOverColumn = (status) => {
    if (dragOverStatus !== status) {
      setDragOverStatus(status);
    }
  };

  const handleDragLeaveColumn = (status) => {
    if (dragOverStatus === status) {
      setDragOverStatus(null);
    }
  };

  const handleDropOnColumn = (e, targetStatus) => {
    e.preventDefault();
    const rawId = e.dataTransfer.getData('text/plain');
    const leadId = Number(rawId) || draggingLeadId;

    setDraggingLeadId(null);
    setDragOverStatus(null);

    if (!leadId) return;
    const draggedLead = leads.find((item) => item.id === leadId);
    if (draggedLead) {
      moveLeadToStatus(draggedLead, targetStatus);
    }
  };

  const hasFilters = Boolean(searchQuery.trim() || sourceFilter || (isAdmin && assigneeFilter));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Lead Pipeline</h2>
          <p className="mt-1 text-sm text-slate-500">
            {canEditLeads
              ? 'Drag and drop lead cards across stages or use the stage selector to update status.'
              : 'View your leads organized across pipeline stages.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => fetchAllLeads(true)}
            disabled={loading || refreshing}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          {canCreateLeads && (
            <Link
              to="/leads/new"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 transition-colors"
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

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          <div className={isAdmin ? 'relative sm:col-span-4' : 'relative sm:col-span-6'}>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter cards by name, company, phone, email..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            />
          </div>

          <div className={isAdmin ? 'sm:col-span-3' : 'sm:col-span-4'}>
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              aria-label="Filter by lead source"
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
            <div className="sm:col-span-3">
              <select
                value={assigneeFilter}
                onChange={(e) => setAssigneeFilter(e.target.value)}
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

          <div className="sm:col-span-2">
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSourceFilter('');
                setAssigneeFilter('');
              }}
              disabled={!hasFilters}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white py-20 text-slate-500 gap-3">
          <Loader2 className="h-6 w-6 animate-spin text-slate-900" />
          <p className="text-sm">Loading lead pipeline...</p>
        </div>
      ) : leads.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
            <Kanban className="h-6 w-6" />
          </div>
          <h3 className="mt-4 text-sm font-semibold text-slate-900">No leads in pipeline yet</h3>
          <p className="mt-1 text-sm text-slate-500 max-w-sm">
            Add your first lead to organize and move deals across pipeline stages.
          </p>
          {canCreateLeads && (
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
        <div className="flex gap-4 overflow-x-auto pb-4">
          {LEAD_STATUSES.map((status) => (
            <LeadPipelineColumn
              key={status}
              status={status}
              leads={leadsByStatus[status] || []}
              canEdit={canEditLeads}
              isDragOver={dragOverStatus === status}
              draggingLeadId={draggingLeadId}
              updatingLeadId={updatingLeadId}
              onDragOver={handleDragOverColumn}
              onDragLeave={handleDragLeaveColumn}
              onDrop={handleDropOnColumn}
              onDragStart={handleDragStart}
              onDragEnd={handleDragEnd}
              onStatusSelect={moveLeadToStatus}
            />
          ))}
        </div>
      )}
    </div>
  );
}
