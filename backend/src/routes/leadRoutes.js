const express = require('express');
const leadController = require('../controllers/leadController');
const leadExcelController = require('../controllers/leadExcelController');
const attachmentController = require('../controllers/attachmentController');
const leadActivityRoutes = require('./leadActivityRoutes');
const { protect, requireAdmin, requirePermission } = require('../middleware/authMiddleware');
const { uploadAttachmentsMiddleware, uploadExcelMiddleware } = require('../middleware/uploadMiddleware');

const router = express.Router();

router.use(protect);

router.get('/export', requirePermission('canExportData'), leadExcelController.exportLeads);
router.get('/import/template', requireAdmin, leadExcelController.downloadLeadTemplate);
router.post('/import/preview', requireAdmin, uploadExcelMiddleware, leadExcelController.previewLeadImport);
router.post('/import', requireAdmin, leadExcelController.confirmLeadImport);

router.use('/:id/activities', leadActivityRoutes);
router.get('/:id/attachments', attachmentController.getLeadAttachments);
router.post(
  '/:id/attachments',
  requirePermission('canUploadAttachments'),
  uploadAttachmentsMiddleware,
  attachmentController.uploadLeadAttachments
);
router.get('/', leadController.getLeads);
router.get('/:id', leadController.getLeadById);
router.post('/', requirePermission('canCreateLeads'), leadController.createLead);
router.post('/:id/convert', requirePermission('canConvertLeads'), leadController.convertLead);
router.patch('/:id/assign', requireAdmin, leadController.assignLead);
router.put('/:id', requirePermission('canEditLeads'), leadController.updateLead);
router.delete('/:id', requirePermission('canDeleteLeads'), leadController.deleteLead);

module.exports = router;
