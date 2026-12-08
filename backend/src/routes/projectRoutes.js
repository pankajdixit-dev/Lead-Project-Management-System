const express = require('express');
const projectController = require('../controllers/projectController');
const projectExcelController = require('../controllers/projectExcelController');
const attachmentController = require('../controllers/attachmentController');
const projectTaskRoutes = require('./projectTaskRoutes');
const { protect, requireAdmin, requirePermission } = require('../middleware/authMiddleware');
const { uploadAttachmentsMiddleware, uploadExcelMiddleware } = require('../middleware/uploadMiddleware');

const router = express.Router();

router.use(protect);

router.get('/export', requirePermission('canExportData'), projectExcelController.exportProjects);
router.get('/import/template', requireAdmin, projectExcelController.downloadProjectTemplate);
router.post('/import/preview', requireAdmin, uploadExcelMiddleware, projectExcelController.previewProjectImport);
router.post('/import', requireAdmin, projectExcelController.confirmProjectImport);

router.use('/:id/tasks', projectTaskRoutes);
router.get('/:id/attachments', attachmentController.getProjectAttachments);
router.post(
  '/:id/attachments',
  requirePermission('canUploadAttachments'),
  uploadAttachmentsMiddleware,
  attachmentController.uploadProjectAttachments
);
router.get('/', projectController.getProjects);
router.get('/:id', projectController.getProjectById);
router.post('/', requirePermission('canCreateProjects'), projectController.createProject);
router.patch('/:id/assign', requireAdmin, projectController.assignProject);
router.put('/:id', requirePermission('canEditProjects'), projectController.updateProject);
router.delete('/:id', requirePermission('canDeleteProjects'), projectController.deleteProject);

module.exports = router;
