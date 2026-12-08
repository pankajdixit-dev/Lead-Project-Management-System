const express = require('express');
const employeeController = require('../controllers/employeeController');
const { protect, requireAdmin } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect, requireAdmin);

router.get('/options', employeeController.getEmployeeOptions);
router.get('/', employeeController.getEmployees);
router.get('/:id', employeeController.getEmployeeById);
router.post('/', employeeController.createEmployee);
router.put('/:id', employeeController.updateEmployee);
router.patch('/:id/status', employeeController.updateEmployeeStatus);
router.put('/:id/password', employeeController.resetEmployeePassword);

module.exports = router;
