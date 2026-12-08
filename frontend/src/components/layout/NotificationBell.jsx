import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  CalendarClock,
  Check,
  CheckCheck,
  Clock,
  Loader2,
} from 'lucide-react';
import notificationService, {
  NOTIFICATIONS_UPDATED_EVENT,
} from '../../services/notificationService';
import { formatDate } from '../../utils/formatters';

const TYPE_STYLES = {
  LEAD_FOLLOWUP_UPCOMING: {
    icon: CalendarClock,
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  LEAD_FOLLOWUP_OVERDUE: {
    icon: AlertTriangle,
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  PROJECT_DEADLINE_UPCOMING: {
    icon: Clock,
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  TASK_DUE_UPCOMING: {
    icon: CalendarClock,
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  TASK_OVERDUE: {
    icon: AlertTriangle,
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
};

export default function NotificationBell() {
  const navigate = useNavigate();
  const containerRef = useRef(null);

  const [isOpen, setIsOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchUnreadCount = useCallback(async () => {
    try {
      const res = await notificationService.getUnreadCount();
      setUnreadCount(res.data?.unreadCount ?? 0);
    } catch {
      // Silent background poll failure; UI error shown on explicit open
    }
  }, []);

  const fetchDropdownNotifications = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await notificationService.getNotifications({ page: 1, limit: 8 });
      setNotifications(res.data?.notifications || []);
      setUnreadCount(res.data?.unreadCount ?? 0);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load notifications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUnreadCount();
    const timer = setInterval(fetchUnreadCount, 60000);
    const handleSync = () => {
      fetchUnreadCount();
      if (isOpen) {
        fetchDropdownNotifications();
      }
    };
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, handleSync);

    return () => {
      clearInterval(timer);
      window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, handleSync);
    };
  }, [fetchUnreadCount, fetchDropdownNotifications, isOpen]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const handleToggle = () => {
    const nextOpen = !isOpen;
    setIsOpen(nextOpen);
    if (nextOpen) {
      fetchDropdownNotifications();
    }
  };

  const handleMarkAsRead = async (e, notification) => {
    e.stopPropagation();
    if (notification.isRead) return;
    try {
      const res = await notificationService.markAsRead(notification.id);
      setNotifications((prev) =>
        prev.map((item) =>
          item.id === notification.id
            ? res.data?.notification || { ...item, isRead: true }
            : item
        )
      );
      setUnreadCount(res.data?.unreadCount ?? Math.max(0, unreadCount - 1));
    } catch {
      // Ignore transient error
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await notificationService.markAllAsRead();
      setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to mark all as read.');
    }
  };

  const handleItemClick = async (notification) => {
    if (!notification.isRead) {
      try {
        await notificationService.markAsRead(notification.id);
      } catch {
        // Proceed with navigation even if markAsRead fails
      }
    }
    setIsOpen(false);
    if (notification.linkPath) {
      navigate(notification.linkPath);
    } else {
      navigate('/notifications');
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
        aria-label="Notifications"
        aria-expanded={isOpen}
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-semibold text-white tabular-nums">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border border-slate-200 bg-white shadow-xl z-50 overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-slate-900">Notifications</h3>
              {unreadCount > 0 && (
                <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 border border-rose-200">
                  {unreadCount} unread
                </span>
              )}
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllAsRead}
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                <span>Mark all read</span>
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-10 text-slate-500 gap-2">
                <Loader2 className="h-5 w-5 animate-spin text-slate-900" />
                <p className="text-xs">Loading notifications...</p>
              </div>
            ) : error ? (
              <div className="p-4 text-xs text-rose-600 text-center">{error}</div>
            ) : notifications.length === 0 ? (
              <div className="py-10 px-4 text-center">
                <Bell className="mx-auto h-6 w-6 text-slate-300" />
                <p className="mt-2 text-xs font-medium text-slate-700">No notifications yet</p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Reminders for upcoming and overdue items will appear here.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {notifications.map((item) => {
                  const meta = TYPE_STYLES[item.type] || TYPE_STYLES.PROJECT_DEADLINE_UPCOMING;
                  const Icon = meta.icon;

                  return (
                    <li
                      key={item.id}
                      onClick={() => handleItemClick(item)}
                      className={`flex items-start gap-3 px-4 py-3 cursor-pointer transition-colors ${
                        item.isRead
                          ? 'bg-white hover:bg-slate-50'
                          : 'bg-indigo-50/40 hover:bg-indigo-50/70'
                      }`}
                    >
                      <div
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${meta.badgeClass}`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p
                            className={`text-xs leading-snug ${
                              item.isRead
                                ? 'font-medium text-slate-700'
                                : 'font-semibold text-slate-900'
                            }`}
                          >
                            {item.title}
                          </p>
                          {!item.isRead && (
                            <span
                              className="mt-1 h-2 w-2 shrink-0 rounded-full bg-indigo-600"
                              title="Unread"
                            />
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500 line-clamp-2">
                          {item.message}
                        </p>
                        <div className="mt-1.5 flex items-center justify-between gap-2">
                          <span className="text-[10px] text-slate-400">
                            Target: {formatDate(item.targetDate)}
                          </span>
                          {!item.isRead && (
                            <button
                              type="button"
                              onClick={(e) => handleMarkAsRead(e, item)}
                              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                            >
                              <Check className="h-3 w-3" />
                              <span>Mark read</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-center">
            <Link
              to="/notifications"
              onClick={() => setIsOpen(false)}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              View all notifications
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
