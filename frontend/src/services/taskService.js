import api from './api';

const taskService = {
  async getProjectTasks(projectId, params = {}) {
    const response = await api.get(`/projects/${projectId}/tasks`, { params });
    return response.data;
  },

  async createProjectTask(projectId, payload) {
    const response = await api.post(`/projects/${projectId}/tasks`, payload);
    return response.data;
  },

  async updateProjectTask(projectId, taskId, payload) {
    const response = await api.put(`/projects/${projectId}/tasks/${taskId}`, payload);
    return response.data;
  },

  async deleteProjectTask(projectId, taskId) {
    const response = await api.delete(`/projects/${projectId}/tasks/${taskId}`);
    return response.data;
  },

  async getTasks(params = {}) {
    const response = await api.get('/tasks', { params });
    return response.data;
  },

  async getTaskById(taskId) {
    const response = await api.get(`/tasks/${taskId}`);
    return response.data;
  },

  async createTask(payload) {
    const response = await api.post('/tasks', payload);
    return response.data;
  },

  async updateTask(taskId, payload) {
    const response = await api.put(`/tasks/${taskId}`, payload);
    return response.data;
  },

  async deleteTask(taskId) {
    const response = await api.delete(`/tasks/${taskId}`);
    return response.data;
  },
};

export default taskService;
