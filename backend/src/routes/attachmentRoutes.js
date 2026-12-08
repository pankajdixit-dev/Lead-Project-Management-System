const express = require('express');
const attachmentController = require('../controllers/attachmentController');
const { protect, requirePermission } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/:attachmentId/preview', attachmentController.previewAttachment);
router.get('/:attachmentId/download', attachmentController.downloadAttachment);
router.delete('/:attachmentId', requirePermission('canDeleteAttachments'), attachmentController.deleteAttachment);

module.exports = router;
