import api from './api';

const dashboardService = {
  async getStats() {
    const response = await api.get('/dashboard/stats');
    return response.data;
  },

  async getRecentLeads(limit = 5) {
    const response = await api.get('/dashboard/recent-leads', { params: { limit } });
    return response.data;
  },

  async getRecentProjects(limit = 5) {
    const response = await api.get('/dashboard/recent-projects', { params: { limit } });
    return response.data;
  },

  async getUpcomingFollowups(limit = 5) {
    const response = await api.get('/dashboard/upcoming-followups', { params: { limit } });
    return response.data;
  },

  async getUpcomingDeadlines(limit = 5) {
    const response = await api.get('/dashboard/upcoming-deadlines', { params: { limit } });
    return response.data;
  },

  async fetchDashboardOverview() {
    const [statsRes, leadsRes, projectsRes, followupsRes, deadlinesRes] = await Promise.all([
      this.getStats(),
      this.getRecentLeads(5),
      this.getRecentProjects(5),
      this.getUpcomingFollowups(5),
      this.getUpcomingDeadlines(5),
    ]);

    return {
      stats: statsRes.data,
      recentLeads: leadsRes.data?.leads || [],
      recentProjects: projectsRes.data?.projects || [],
      upcomingFollowups: followupsRes.data?.followups || [],
      upcomingDeadlines: deadlinesRes.data?.deadlines || [],
    };
  },
};

export default dashboardService;
