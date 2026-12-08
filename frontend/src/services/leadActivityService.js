import api from './api';

const leadActivityService = {
  async getActivities(leadId) {
    const response = await api.get(`/leads/${leadId}/activities`);
    return response.data;
  },

  async getActivityById(leadId, activityId) {
    const response = await api.get(`/leads/${leadId}/activities/${activityId}`);
    return response.data;
  },

  async createActivity(leadId, payload) {
    const response = await api.post(`/leads/${leadId}/activities`, payload);
    return response.data;
  },

  async updateActivity(leadId, activityId, payload) {
    const response = await api.put(`/leads/${leadId}/activities/${activityId}`, payload);
    return response.data;
  },

  async deleteActivity(leadId, activityId) {
    const response = await api.delete(`/leads/${leadId}/activities/${activityId}`);
    return response.data;
  },
};

export default leadActivityService;
