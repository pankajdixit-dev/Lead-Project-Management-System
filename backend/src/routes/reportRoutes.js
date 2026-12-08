const express = require('express');
const reportController = require('../controllers/reportController');
const { protect, requireAdmin } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect, requireAdmin);

router.get('/leads', reportController.getLeadReport);
router.get('/leads/export', reportController.exportLeadReport);
router.get('/projects', reportController.getProjectReport);
router.get('/projects/export', reportController.exportProjectReport);
router.get('/dashboard', reportController.getDashboardReport);
router.get('/dashboard/export', reportController.exportDashboardReport);
router.get('/employees', reportController.getEmployeePerformanceOverview);
router.get('/employees/export', reportController.exportEmployeePerformanceReport);
router.get('/employees/:employeeId', reportController.getEmployeeDetailReport);
router.get('/employees/:employeeId/export', reportController.exportEmployeeDetailReport);

module.exports = router;
