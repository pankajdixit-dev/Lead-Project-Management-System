const express = require('express');
const taskController = require('../controllers/taskController');
const { requirePermission } = require('../middleware/authMiddleware');

const router = express.Router({ mergeParams: true });

router.get('/', taskController.getProjectTasks);
router.post('/', requirePermission('canManageTasks'), taskController.createProjectTask);
router.get('/:taskId', taskController.getProjectTaskById);
router.put('/:taskId', requirePermission('canManageTasks'), taskController.updateProjectTask);
router.delete('/:taskId', requirePermission('canManageTasks'), taskController.deleteProjectTask);

module.exports = router;
