import api from './api';

const projectService = {
  async getProjects(params = {}) {
    const response = await api.get('/projects', { params });
    return response.data;
  },

  async getProjectById(id) {
    const response = await api.get(`/projects/${id}`);
    return response.data;
  },

  async createProject(payload) {
    const response = await api.post('/projects', payload);
    return response.data;
  },

  async updateProject(id, payload) {
    const response = await api.put(`/projects/${id}`, payload);
    return response.data;
  },

  async assignProject(id, assignedToId) {
    const response = await api.patch(`/projects/${id}/assign`, { assignedToId });
    return response.data;
  },

  async deleteProject(id) {
    const response = await api.delete(`/projects/${id}`);
    return response.data;
  },

  async exportProjects(params = {}) {
    const response = await api.get('/projects/export', {
      params,
      responseType: 'blob',
    });
    return response.data;
  },

  async downloadProjectTemplate() {
    const response = await api.get('/projects/import/template', {
      responseType: 'blob',
    });
    return response.data;
  },

  async previewProjectImport(file) {
    const formData = new FormData();
    formData.append('file', file);
    const response = await api.post('/projects/import/preview', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  async confirmProjectImport(rows) {
    const response = await api.post('/projects/import', { rows });
    return response.data;
  },
};

export default projectService;
