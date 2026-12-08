import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  CalendarClock,
  Check,
  CheckCheck,
  Clock,
  ExternalLink,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import notificationService from '../../services/notificationService';
import {
  NOTIFICATION_TYPE_OPTIONS,
  formatDate,
  formatDateTime,
} from '../../utils/formatters';
import AlertBanner from '../../components/common/AlertBanner';
import Pagination from '../../components/common/Pagination';

const TYPE_META = {
  LEAD_FOLLOWUP_UPCOMING: {
    label: 'Upcoming Follow-up',
    icon: CalendarClock,
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  LEAD_FOLLOWUP_OVERDUE: {
    label: 'Overdue Follow-up',
    icon: AlertTriangle,
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  PROJECT_DEADLINE_UPCOMING: {
    label: 'Project Deadline',
    icon: Clock,
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  TASK_DUE_UPCOMING: {
    label: 'Task Due Soon',
    icon: CalendarClock,
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  TASK_OVERDUE: {
    label: 'Overdue Task',
    icon: AlertTriangle,
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
};

export default function NotificationsPage() {
  const { isAdmin } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 15,
    totalPages: 1,
  });

  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await notificationService.getNotifications({
        status: statusFilter,
        type: typeFilter || undefined,
        page,
        limit: 15,
      });
      setNotifications(response.data?.notifications || []);
      setUnreadCount(response.data?.unreadCount ?? 0);
      setPagination(
        response.data?.pagination || { total: 0, page: 1, limit: 15, totalPages: 1 }
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load notifications.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, typeFilter, page]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const handleCheckReminders = async () => {
    setChecking(true);
    setError('');
    setSuccessMessage('');
    try {
      const res = await notificationService.generateReminders();
      const created = res.data?.createdCount ?? 0;
      setSuccessMessage(
        created > 0
          ? `Reminder scan completed: ${created} new notification(s) generated.`
          : 'Reminder scan completed: all reminders are up to date.'
      );
      await fetchNotifications();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to check reminders.');
    } finally {
      setChecking(false);
    }
  };

  const handleMarkAsRead = async (notification) => {
    if (notification.isRead) return;
    setError('');
    try {
      await notificationService.markAsRead(notification.id);
      setSuccessMessage('Notification marked as read.');
      await fetchNotifications();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to mark notification as read.');
    }
  };

  const handleMarkAllAsRead = async () => {
    setMarkingAll(true);
    setError('');
    try {
      const res = await notificationService.markAllAsRead();
      const updated = res.data?.updatedCount ?? 0;
      setSuccessMessage(
        updated > 0
          ? `Marked ${updated} notification(s) as read.`
          : 'All notifications are already read.'
      );
      await fetchNotifications();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to mark all notifications as read.');
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Notifications & Reminders</h2>
          <p className="mt-1 text-sm text-slate-500">
            Stay on top of upcoming and overdue lead follow-ups, project deadlines, and tasks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isAdmin && (
            <button
              type="button"
              onClick={handleCheckReminders}
              disabled={checking || loading}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`} />
              <span>{checking ? 'Checking...' : 'Check Reminders'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleMarkAllAsRead}
            disabled={markingAll || unreadCount === 0}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
          >
            <CheckCheck className="h-4 w-4" />
            <span>Mark All as Read</span>
          </button>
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
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 p-4">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'all', label: 'All' },
              { id: 'unread', label: `Unread (${unreadCount})` },
              { id: 'read', label: 'Read' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.id);
                  setPage(1);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  statusFilter === tab.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="w-full sm:w-64">
            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter notifications by type"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-slate-900 focus:outline-none"
            >
              <option value="">All Reminder Types</option>
              {NOTIFICATION_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-16 text-slate-500 gap-3">
            <Loader2 className="h-6 w-6 animate-spin text-slate-900" />
            <p className="text-sm">Loading notifications...</p>
          </div>
        ) : notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
              <Bell className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-sm font-semibold text-slate-900">
              {statusFilter === 'unread'
                ? 'You are all caught up'
                : 'No notifications found'}
            </h3>
            <p className="mt-1 text-sm text-slate-500 max-w-sm">
              {statusFilter === 'unread'
                ? 'There are no unread notifications right now.'
                : isAdmin
                  ? 'Click "Check Reminders" to scan for upcoming or overdue items.'
                  : 'Reminders for your assigned leads, projects, and tasks will appear here.'}
            </p>
          </div>
        ) : (
          <>
            <ul className="divide-y divide-slate-200">
              {notifications.map((item) => {
                const meta = TYPE_META[item.type] || TYPE_META.PROJECT_DEADLINE_UPCOMING;
                const Icon = meta.icon;

                return (
                  <li
                    key={item.id}
                    className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between transition-colors ${
                      item.isRead ? 'bg-white' : 'bg-indigo-50/35'
                    }`}
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div
                        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${meta.badgeClass}`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                          <h4
                            className={`text-sm ${
                              item.isRead
                                ? 'font-medium text-slate-800'
                                : 'font-semibold text-slate-900'
                            }`}
                          >
                            {item.title}
                          </h4>
                          {!item.isRead && (
                            <span className="inline-flex rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                              New
                            </span>
                          )}
                        </div>

                        <p className="text-sm text-slate-600">{item.message}</p>

                        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
                          <span>Target Date: {formatDate(item.targetDate)}</span>
                          <span>Generated: {formatDateTime(item.createdAt)}</span>
                          {item.isRead && item.readAt && (
                            <span>Read: {formatDateTime(item.readAt)}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {!item.isRead && (
                        <button
                          type="button"
                          onClick={() => handleMarkAsRead(item)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>Mark as Read</span>
                        </button>
                      )}

                      {item.linkPath && (
                        <Link
                          to={item.linkPath}
                          onClick={() => {
                            if (!item.isRead) {
                              notificationService.markAsRead(item.id).catch(() => {});
                            }
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100/70"
                        >
                          <span>Open</span>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>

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
    </div>
  );
}
