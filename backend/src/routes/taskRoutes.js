const express = require('express');
const taskController = require('../controllers/taskController');
const { protect, requirePermission } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/', taskController.getTasks);
router.post('/', requirePermission('canManageTasks'), taskController.createTask);
router.get('/:taskId', taskController.getTaskById);
router.put('/:taskId', requirePermission('canManageTasks'), taskController.updateTask);
router.delete('/:taskId', requirePermission('canManageTasks'), taskController.deleteTask);

module.exports = router;
