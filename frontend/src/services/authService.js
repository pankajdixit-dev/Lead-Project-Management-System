import api from './api';

const authService = {
  async login(credentials) {
    const response = await api.post('/auth/login', credentials);
    return response.data;
  },

  async getMe() {
    const response = await api.get('/auth/me');
    return response.data;
  },

  async updateProfile(payload) {
    const response = await api.put('/auth/profile', payload);
    return response.data;
  },

  async changePassword(payload) {
    const response = await api.put('/auth/password', payload);
    return response.data;
  },
};

export default authService;
