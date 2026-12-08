import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  IndianRupee,
  ExternalLink,
  FolderPlus,
  Loader2,
  Mail,
  Pencil,
  Phone,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { mergeAssigneeOption, useEmployeeOptions } from '../../hooks/useEmployeeOptions';
import leadService from '../../services/leadService';
import AlertBanner from '../../components/common/AlertBanner';
import AssigneeBadge from '../../components/common/AssigneeBadge';
import AttachmentsSection from '../../components/common/AttachmentsSection';
import ConfirmModal from '../../components/common/ConfirmModal';
import StatusBadge from '../../components/common/StatusBadge';
import ConvertLeadModal from '../../components/forms/ConvertLeadModal';
import LeadActivityTimeline from '../../components/leads/LeadActivityTimeline';
import {
  formatCurrency,
  formatDate,
  formatLeadCode,
  formatProjectCode,
} from '../../utils/formatters';

export default function LeadDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAdmin, hasPermission } = useAuth();
  const { employees } = useEmployeeOptions();

  const canEditLeads = hasPermission('canEditLeads');
  const canDeleteLeads = hasPermission('canDeleteLeads');
  const canConvertLeads = hasPermission('canConvertLeads');

  const [lead, setLead] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState(location.state?.successMessage || '');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [selectedAssigneeId, setSelectedAssigneeId] = useState('');
  const [assigning, setAssigning] = useState(false);
  const [assignError, setAssignError] = useState('');

  const [convertModalOpen, setConvertModalOpen] = useState(false);
  const [converting, setConverting] = useState(false);
  const [convertError, setConvertError] = useState('');

  useEffect(() => {
    if (location.state?.successMessage) {
      setSuccessMessage(location.state.successMessage);
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location, navigate]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    leadService
      .getLeadById(id)
      .then((res) => {
        if (active) {
          const loaded = res.data?.lead || null;
          setLead(loaded);
          setSelectedAssigneeId(loaded?.assignedToId ? String(loaded.assignedToId) : '');
        }
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || 'Failed to load lead details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await leadService.deleteLead(id);
      navigate('/leads', {
        state: { successMessage: `Lead "${lead?.leadName}" deleted successfully.` },
      });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete lead.');
      setConfirmOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  const handleAssignLead = async (e) => {
    e.preventDefault();
    setAssigning(true);
    setAssignError('');
    setSuccessMessage('');
    try {
      const nextAssigneeId = selectedAssigneeId ? Number(selectedAssigneeId) : null;
      const res = await leadService.assignLead(id, nextAssigneeId);
      const updated = res.data?.lead;
      if (updated) {
        setLead(updated);
        setSelectedAssigneeId(updated.assignedToId ? String(updated.assignedToId) : '');
      }
      setSuccessMessage('Lead assignment updated successfully.');
    } catch (err) {
      setAssignError(err.response?.data?.message || 'Failed to update lead assignment.');
    } finally {
      setAssigning(false);
    }
  };

  const handleConvertLead = async (projectPayload) => {
    setConverting(true);
    setConvertError('');
    try {
      const response = await leadService.convertLead(id, projectPayload);
      const createdProject = response.data?.project;
      setConvertModalOpen(false);
      navigate(`/projects/${createdProject.id}`, {
        state: {
          successMessage: `Lead "${lead?.leadName}" converted to project "${createdProject.projectName}" successfully.`,
        },
      });
    } catch (err) {
      setConvertError(err.response?.data?.message || 'Failed to convert lead to project.');
    } finally {
      setConverting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-slate-500 gap-3">
        <Loader2 className="h-6 w-6 animate-spin text-slate-900" />
        <p className="text-sm">Loading lead details...</p>
      </div>
    );
  }

  if (error || !lead) {
    return (
      <div className="max-w-2xl space-y-4">
        <AlertBanner type="error" message={error || 'Lead not found.'} />
        <Link
          to="/leads"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to All Leads</span>
        </Link>
      </div>
    );
  }

  const isEligibleForConversion = !lead.project && lead.status !== 'Lost';
  const assigneeOptions = mergeAssigneeOption(employees, lead.assignedTo);

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            to="/leads"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to All Leads</span>
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-mono font-semibold text-slate-700">
              {formatLeadCode(lead.id)}
            </span>
            <h2 className="text-xl font-semibold text-slate-900">{lead.leadName}</h2>
            <StatusBadge status={lead.status} />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isEligibleForConversion && canConvertLeads && (
            <button
              type="button"
              onClick={() => {
                setConvertError('');
                setConvertModalOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 cursor-pointer"
            >
              <FolderPlus className="h-4 w-4" />
              <span>Convert to Project</span>
            </button>
          )}
          {canEditLeads && (
            <Link
              to={`/leads/${lead.id}/edit`}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Pencil className="h-4 w-4" />
              <span>Edit</span>
            </Link>
          )}
          {canDeleteLeads && (
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-medium text-rose-700 hover:bg-rose-100 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
              <span>Delete</span>
            </button>
          )}
        </div>
      </div>

      {assignError && (
        <AlertBanner type="error" message={assignError} onClose={() => setAssignError('')} />
      )}

      {successMessage && (
        <AlertBanner
          type="success"
          message={successMessage}
          onClose={() => setSuccessMessage('')}
        />
      )}

      {lead.project && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-5 py-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-emerald-900">
                Converted to Project ({formatProjectCode(lead.project.id)})
              </p>
              <p className="text-xs text-emerald-800 mt-0.5">
                {lead.project.projectName} — Status: {lead.project.status}
              </p>
            </div>
          </div>
          <Link
            to={`/projects/${lead.project.id}`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-xs font-medium text-emerald-800 border border-emerald-200 hover:bg-emerald-100/60"
          >
            <span>View Project</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-6">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-500">
              <Building2 className="h-3.5 w-3.5" />
              Company
            </p>
            <p className="mt-1.5 text-sm font-medium text-slate-900">
              {lead.companyName || '—'}
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-500">
              <Mail className="h-3.5 w-3.5" />
              Email Address
            </p>
            <p className="mt-1.5 text-sm font-medium text-slate-900 break-all">{lead.email}</p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-500">
              <Phone className="h-3.5 w-3.5" />
              Phone / Mobile
            </p>
            <p className="mt-1.5 text-sm font-medium text-slate-900">{lead.mobile}</p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Interested Service
            </p>
            <p className="mt-1.5 text-sm font-medium text-slate-900">{lead.interestedService}</p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Lead Source
            </p>
            <p className="mt-1.5 text-sm font-medium text-slate-900">{lead.source}</p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-500">
              <IndianRupee className="h-3.5 w-3.5" />
              Estimated Budget
            </p>
            <p className="mt-1.5 text-sm font-medium text-slate-900">
              {formatCurrency(lead.estimatedBudget)}
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-500">
              <Calendar className="h-3.5 w-3.5" />
              Follow-up Date
            </p>
            <p className="mt-1.5 text-sm font-medium text-slate-900">
              {formatDate(lead.followUpDate)}
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Created On
            </p>
            <p className="mt-1.5 text-sm font-medium text-slate-900">
              {formatDate(lead.createdAt)}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {lead.createdBy?.name ? `By ${lead.createdBy.name}` : 'Historical record'}
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Last Updated
            </p>
            <p className="mt-1.5 text-sm font-medium text-slate-900">
              {formatDate(lead.updatedAt)}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {lead.updatedBy?.name ? `By ${lead.updatedBy.name}` : 'No recorded modifier'}
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-500">
              <UserCheck className="h-3.5 w-3.5" />
              Assigned Employee
            </p>
            <div className="mt-2">
              <AssigneeBadge assignedTo={lead.assignedTo} />
            </div>
            {isAdmin && (
              <form onSubmit={handleAssignLead} className="mt-3 flex items-center gap-2">
                <select
                  value={selectedAssigneeId}
                  onChange={(e) => setSelectedAssigneeId(e.target.value)}
                  disabled={assigning}
                  aria-label="Assign lead to employee"
                  className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-slate-900 focus:outline-none"
                >
                  <option value="">Unassigned</option>
                  {assigneeOptions.map((emp) => (
                    <option key={emp.id} value={String(emp.id)}>
                      {emp.name}
                      {emp.isCurrentInactive ? ' (Inactive)' : ''}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={
                    assigning ||
                    (selectedAssigneeId || '') === (lead.assignedToId ? String(lead.assignedToId) : '')
                  }
                  className="rounded-md bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                >
                  {assigning ? 'Saving...' : 'Assign'}
                </button>
              </form>
            )}
          </div>
        </div>

        <div className="border-t border-slate-100 pt-5">
          <h3 className="text-sm font-semibold text-slate-900">Description / Notes</h3>
          <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600 leading-relaxed">
            {lead.description || 'No additional notes recorded for this lead.'}
          </p>
        </div>
      </div>

      <ConvertLeadModal
        isOpen={convertModalOpen}
        lead={lead}
        submitting={converting}
        apiError={convertError}
        onConfirm={handleConvertLead}
        onClose={() => !converting && setConvertModalOpen(false)}
      />

      <LeadActivityTimeline
        leadId={lead.id}
        onFollowUpDateSync={(nextDate) =>
          setLead((prev) => (prev ? { ...prev, followUpDate: nextDate } : prev))
        }
      />

      <AttachmentsSection entityType="lead" entityId={lead.id} />

      <ConfirmModal
        isOpen={confirmOpen}
        title="Delete Lead"
        message={`Are you sure you want to delete "${lead.leadName}"? This action cannot be undone.`}
        confirmLabel="Delete Lead"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => !deleting && setConfirmOpen(false)}
      />
    </div>
  );
}
