import api from './api';

const settingsService = {
  async getSettings() {
    const response = await api.get('/settings');
    return response.data;
  },

  async getClientConfig() {
    const response = await api.get('/settings/client-config');
    return response.data;
  },

  async updateSettings(payload) {
    const response = await api.put('/settings', payload);
    return response.data;
  },

  async uploadLogo(file) {
    const formData = new FormData();
    formData.append('logo', file);
    const response = await api.post('/settings/logo', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  async fetchLogoBlob() {
    const response = await api.get('/settings/logo', {
      responseType: 'blob',
    });
    return response.data;
  },

  async deleteLogo() {
    const response = await api.delete('/settings/logo');
    return response.data;
  },
};

export default settingsService;
