const express = require('express');
const authController = require('../controllers/authController');
const { protect, requireAdmin } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/login', authController.login);
router.get('/me', protect, authController.getMe);
router.put('/profile', protect, requireAdmin, authController.updateProfile);
router.put('/password', protect, authController.updatePassword);

module.exports = router;
