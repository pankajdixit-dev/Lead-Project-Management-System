import api from './api';

const NOTIFICATIONS_UPDATED_EVENT = 'lpms:notifications-updated';

export const notifyNotificationsUpdated = () => {
  window.dispatchEvent(new CustomEvent(NOTIFICATIONS_UPDATED_EVENT));
};

export { NOTIFICATIONS_UPDATED_EVENT };

const notificationService = {
  async getNotifications(params = {}) {
    const response = await api.get('/notifications', { params });
    return response.data;
  },

  async getUnreadCount() {
    const response = await api.get('/notifications/unread-count');
    return response.data;
  },

  async generateReminders() {
    const response = await api.post('/notifications/generate');
    notifyNotificationsUpdated();
    return response.data;
  },

  async markAsRead(id) {
    const response = await api.patch(`/notifications/${id}/read`);
    notifyNotificationsUpdated();
    return response.data;
  },

  async markAllAsRead() {
    const response = await api.patch('/notifications/read-all');
    notifyNotificationsUpdated();
    return response.data;
  },
};

export default notificationService;
