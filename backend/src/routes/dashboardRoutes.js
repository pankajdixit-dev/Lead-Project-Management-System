const express = require('express');
const dashboardController = require('../controllers/dashboardController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/stats', dashboardController.getStats);
router.get('/recent-leads', dashboardController.getRecentLeads);
router.get('/recent-projects', dashboardController.getRecentProjects);
router.get('/upcoming-followups', dashboardController.getUpcomingFollowups);
router.get('/upcoming-deadlines', dashboardController.getUpcomingDeadlines);

module.exports = router;
