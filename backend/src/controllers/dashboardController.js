const dashboardService = require('../services/dashboardService');

const getStats = async (req, res, next) => {
  try {
    const stats = await dashboardService.getDashboardStats(req.user);
    res.status(200).json({
      success: true,
      data: stats,
    });
  } catch (error) {
    next(error);
  }
};

const getRecentLeads = async (req, res, next) => {
  try {
    const leads = await dashboardService.getRecentLeads(req.query.limit, req.user);
    res.status(200).json({
      success: true,
      data: { leads },
    });
  } catch (error) {
    next(error);
  }
};

const getRecentProjects = async (req, res, next) => {
  try {
    const projects = await dashboardService.getRecentProjects(req.query.limit, req.user);
    res.status(200).json({
      success: true,
      data: { projects },
    });
  } catch (error) {
    next(error);
  }
};

const getUpcomingFollowups = async (req, res, next) => {
  try {
    const followups = await dashboardService.getUpcomingFollowups(req.query.limit, req.user);
    res.status(200).json({
      success: true,
      data: { followups },
    });
  } catch (error) {
    next(error);
  }
};

const getUpcomingDeadlines = async (req, res, next) => {
  try {
    const deadlines = await dashboardService.getUpcomingDeadlines(req.query.limit, req.user);
    res.status(200).json({
      success: true,
      data: { deadlines },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getStats,
  getRecentLeads,
  getRecentProjects,
  getUpcomingFollowups,
  getUpcomingDeadlines,
};
