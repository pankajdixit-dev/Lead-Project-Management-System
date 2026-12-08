const express = require('express');
const settingsController = require('../controllers/settingsController');
const { protect, requireAdmin } = require('../middleware/authMiddleware');
const { uploadLogoMiddleware } = require('../middleware/uploadMiddleware');

const router = express.Router();

router.use(protect);

router.get('/client-config', settingsController.getClientConfig);
router.get('/logo', settingsController.getLogo);

router.get('/', requireAdmin, settingsController.getSettings);
router.put('/', requireAdmin, settingsController.updateSettings);
router.post('/logo', requireAdmin, uploadLogoMiddleware, settingsController.uploadLogo);
router.delete('/logo', requireAdmin, settingsController.deleteLogo);

module.exports = router;
