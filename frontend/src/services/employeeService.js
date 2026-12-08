import api from './api';

const employeeService = {
  async getEmployees(params = {}) {
    const response = await api.get('/employees', { params });
    return response.data;
  },

  async getEmployeeOptions() {
    const response = await api.get('/employees/options');
    return response.data;
  },

  async getEmployeeById(id) {
    const response = await api.get(`/employees/${id}`);
    return response.data;
  },

  async createEmployee(payload) {
    const response = await api.post('/employees', payload);
    return response.data;
  },

  async updateEmployee(id, payload) {
    const response = await api.put(`/employees/${id}`, payload);
    return response.data;
  },

  async updateEmployeeStatus(id, isActive) {
    const response = await api.patch(`/employees/${id}/status`, { isActive });
    return response.data;
  },

  async resetEmployeePassword(id, payload) {
    const response = await api.put(`/employees/${id}/password`, payload);
    return response.data;
  },
};

export default employeeService;
