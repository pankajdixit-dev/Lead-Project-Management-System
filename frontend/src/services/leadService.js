import api from './api';

const leadService = {
  async getLeads(params = {}) {
    const response = await api.get('/leads', { params });
    return response.data;
  },

  async getLeadById(id) {
    const response = await api.get(`/leads/${id}`);
    return response.data;
  },

  async createLead(payload) {
    const response = await api.post('/leads', payload);
    return response.data;
  },

  async updateLead(id, payload) {
    const response = await api.put(`/leads/${id}`, payload);
    return response.data;
  },

  async assignLead(id, assignedToId) {
    const response = await api.patch(`/leads/${id}/assign`, { assignedToId });
    return response.data;
  },

  async deleteLead(id) {
    const response = await api.delete(`/leads/${id}`);
    return response.data;
  },

  async convertLead(id, payload) {
    const response = await api.post(`/leads/${id}/convert`, payload);
    return response.data;
  },

  async exportLeads(params = {}) {
    const response = await api.get('/leads/export', {
      params,
      responseType: 'blob',
    });
    return response.data;
  },

  async downloadLeadTemplate() {
    const response = await api.get('/leads/import/template', {
      responseType: 'blob',
    });
    return response.data;
  },

  async previewLeadImport(file) {
    const formData = new FormData();
    formData.append('file', file);
    const response = await api.post('/leads/import/preview', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  async confirmLeadImport(rows) {
    const response = await api.post('/leads/import', { rows });
    return response.data;
  },
};

export default leadService;
