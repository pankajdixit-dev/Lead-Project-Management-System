import api from './api';

const reportService = {
  async getLeadReport(params = {}) {
    const response = await api.get('/reports/leads', { params });
    return response.data;
  },

  async exportLeadReport(params = {}) {
    const response = await api.get('/reports/leads/export', {
      params,
      responseType: 'blob',
    });
    return response.data;
  },

  async getProjectReport(params = {}) {
    const response = await api.get('/reports/projects', { params });
    return response.data;
  },

  async exportProjectReport(params = {}) {
    const response = await api.get('/reports/projects/export', {
      params,
      responseType: 'blob',
    });
    return response.data;
  },

  async getDashboardReport(params = {}) {
    const response = await api.get('/reports/dashboard', { params });
    return response.data;
  },

  async exportDashboardReport(params = {}) {
    const response = await api.get('/reports/dashboard/export', {
      params,
      responseType: 'blob',
    });
    return response.data;
  },

  async getEmployeePerformanceReport(params = {}) {
    const response = await api.get('/reports/employees', { params });
    return response.data;
  },

  async exportEmployeePerformanceReport(params = {}) {
    const response = await api.get('/reports/employees/export', {
      params,
      responseType: 'blob',
    });
    return response.data;
  },

  async getEmployeeDetailReport(employeeId, params = {}) {
    const response = await api.get(`/reports/employees/${employeeId}`, { params });
    return response.data;
  },

  async exportEmployeeDetailReport(employeeId, params = {}) {
    const response = await api.get(`/reports/employees/${employeeId}/export`, {
      params,
      responseType: 'blob',
    });
    return response.data;
  },
};

export default reportService;
