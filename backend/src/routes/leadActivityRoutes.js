const express = require('express');
const leadActivityController = require('../controllers/leadActivityController');
const { requirePermission } = require('../middleware/authMiddleware');

const router = express.Router({ mergeParams: true });

router.get('/', leadActivityController.getActivities);
router.post('/', requirePermission('canManageActivities'), leadActivityController.createActivity);
router.get('/:activityId', leadActivityController.getActivityById);
router.put('/:activityId', requirePermission('canManageActivities'), leadActivityController.updateActivity);
router.delete('/:activityId', requirePermission('canManageActivities'), leadActivityController.deleteActivity);

module.exports = router;
