import { useCallback, useEffect, useState } from 'react';
import {
  CalendarClock,
  FileText,
  History,
  Loader2,
  Mail,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Phone,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import leadActivityService from '../../services/leadActivityService';
import { formatDateTime } from '../../utils/formatters';
import AlertBanner from '../common/AlertBanner';
import ConfirmModal from '../common/ConfirmModal';
import LeadActivityModal from '../forms/LeadActivityModal';

const TYPE_META = {
  CALL: {
    label: 'Call',
    icon: Phone,
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
    dotClass: 'bg-sky-50 text-sky-600 border-sky-200',
  },
  WHATSAPP: {
    label: 'WhatsApp',
    icon: MessageSquare,
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-50 text-emerald-600 border-emerald-200',
  },
  EMAIL: {
    label: 'Email',
    icon: Mail,
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    dotClass: 'bg-indigo-50 text-indigo-600 border-indigo-200',
  },
  MEETING: {
    label: 'Meeting',
    icon: Users,
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    dotClass: 'bg-amber-50 text-amber-600 border-amber-200',
  },
  NOTE: {
    label: 'Note',
    icon: FileText,
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    dotClass: 'bg-slate-100 text-slate-600 border-slate-200',
  },
  OTHER: {
    label: 'Other',
    icon: MoreHorizontal,
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    dotClass: 'bg-slate-100 text-slate-600 border-slate-200',
  },
};

export default function LeadActivityTimeline({ leadId, onFollowUpDateSync }) {
  const { hasPermission } = useAuth();
  const canManageActivities = hasPermission('canManageActivities');
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const [activityToDelete, setActivityToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchActivities = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await leadActivityService.getActivities(leadId);
      setActivities(response.data?.activities || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load activity history.');
    } finally {
      setLoading(false);
    }
  }, [leadId]);

  useEffect(() => {
    fetchActivities();
  }, [fetchActivities]);

  const handleOpenAdd = () => {
    setEditingActivity(null);
    setFormError('');
    setModalOpen(true);
  };

  const handleOpenEdit = (activity) => {
    setEditingActivity(activity);
    setFormError('');
    setModalOpen(true);
  };

  const handleSaveActivity = async (payload) => {
    setSubmitting(true);
    setFormError('');
    try {
      let response;
      if (editingActivity) {
        response = await leadActivityService.updateActivity(leadId, editingActivity.id, payload);
        setSuccessMessage('Activity updated successfully.');
      } else {
        response = await leadActivityService.createActivity(leadId, payload);
        setSuccessMessage('Activity logged successfully.');
      }

      if (onFollowUpDateSync && response.data && 'leadFollowUpDate' in response.data) {
        onFollowUpDateSync(response.data.leadFollowUpDate);
      }

      setModalOpen(false);
      setEditingActivity(null);
      await fetchActivities();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to save activity.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!activityToDelete) return;
    setDeleting(true);
    setError('');
    try {
      const response = await leadActivityService.deleteActivity(leadId, activityToDelete.id);
      if (onFollowUpDateSync && response.data && 'leadFollowUpDate' in response.data) {
        onFollowUpDateSync(response.data.leadFollowUpDate);
      }
      setSuccessMessage(`Activity "${activityToDelete.title}" deleted successfully.`);
      setActivityToDelete(null);
      await fetchActivities();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete activity.');
      setActivityToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 px-6 py-4">
        <div className="flex items-center gap-2.5">
          <History className="h-4 w-4 text-slate-700" />
          <h3 className="text-base font-semibold text-slate-900">
            Follow-up History & Activity Timeline
          </h3>
          {!loading && (
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
              {activities.length}
            </span>
          )}
        </div>

        {canManageActivities && (
          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add Activity</span>
          </button>
        )}
      </div>

      <div className="p-6 space-y-4">
        {successMessage && (
          <AlertBanner
            type="success"
            message={successMessage}
            onClose={() => setSuccessMessage('')}
          />
        )}

        {error && <AlertBanner type="error" message={error} onClose={() => setError('')} />}

        {loading ? (
          <div className="flex flex-col items-center justify-center py-12 text-slate-500 gap-2.5">
            <Loader2 className="h-5 w-5 animate-spin text-slate-900" />
            <p className="text-sm">Loading activity history...</p>
          </div>
        ) : activities.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/50 px-6 py-12 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500">
              <History className="h-5 w-5" />
            </div>
            <h4 className="mt-3 text-sm font-semibold text-slate-900">No activities logged yet</h4>
            <p className="mt-1 text-xs text-slate-500 max-w-sm">
              Track calls, WhatsApp chats, emails, meetings, and internal notes for this lead.
            </p>
            {canManageActivities && (
              <button
                type="button"
                onClick={handleOpenAdd}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Log First Activity</span>
              </button>
            )}
          </div>
        ) : (
          <ol className="relative space-y-5 before:absolute before:left-4 before:top-2 before:bottom-2 before:w-px before:bg-slate-200">
            {activities.map((activity) => {
              const meta = TYPE_META[activity.type] || TYPE_META.OTHER;
              const Icon = meta.icon;

              return (
                <li key={activity.id} className="relative pl-11">
                  <span
                    className={`absolute left-0 top-1 flex h-8 w-8 items-center justify-center rounded-full border ${meta.dotClass}`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>

                  <div className="rounded-lg border border-slate-200 bg-slate-50/40 p-4">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                          <h4 className="text-sm font-semibold text-slate-900 break-words">
                            {activity.title}
                          </h4>
                        </div>
                        <p className="text-xs text-slate-500">
                          {formatDateTime(activity.activityDate)}
                          {activity.user?.name ? ` · Logged by ${activity.user.name}` : ''}
                          {activity.updatedBy?.name ? ` · Updated by ${activity.updatedBy.name}` : ''}
                        </p>
                      </div>

                      {canManageActivities && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(activity)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600 cursor-pointer"
                            title="Edit activity"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setActivityToDelete(activity)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                            title="Delete activity"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </div>

                    {activity.description && (
                      <p className="mt-2.5 whitespace-pre-wrap text-sm text-slate-600 leading-relaxed">
                        {activity.description}
                      </p>
                    )}

                    {activity.nextFollowUpDate && (
                      <div className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800">
                        <CalendarClock className="h-3.5 w-3.5" />
                        <span>Next Follow-up: {formatDateTime(activity.nextFollowUpDate)}</span>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      <LeadActivityModal
        isOpen={modalOpen}
        initialData={editingActivity}
        submitting={submitting}
        apiError={formError}
        onSubmit={handleSaveActivity}
        onClose={() => !submitting && setModalOpen(false)}
      />

      <ConfirmModal
        isOpen={Boolean(activityToDelete)}
        title="Delete Activity"
        message={
          activityToDelete
            ? `Are you sure you want to delete "${activityToDelete.title}"?`
            : ''
        }
        confirmLabel="Delete Activity"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => !deleting && setActivityToDelete(null)}
      />
    </section>
  );
}
