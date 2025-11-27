const express = require('express');
const router = express.Router();
const adminController = require('../controller/adminController');
const { verifierToken, verifierAdmin } = require('../middleware/authMiddleware');
const { adminLimiter } = require('../middleware/rateLimiter');

// All admin routes require authentication and admin role
router.use(verifierToken);
router.use(verifierAdmin);
router.use(adminLimiter);

// ==================== DASHBOARD ====================
router.get('/dashboard', adminController.getDashboardStats);
router.get('/analytics', adminController.getAnalytics);

// ==================== USER MANAGEMENT ====================
router.get('/users', adminController.listUsers);
router.get('/users/:id', adminController.getUserDetails);
router.put('/users/:id', adminController.updateUser);
router.post('/users/:id/suspend', adminController.suspendUser);
router.post('/users/:id/unsuspend', adminController.unsuspendUser);
router.delete('/users/:id', adminController.deleteUser);
router.post('/users/:id/reset-password', adminController.resetUserPassword);
router.post('/users/:id/impersonate', adminController.impersonateUser);

// ==================== MESSAGE MODERATION ====================
router.get('/messages', adminController.getAllMessages);
router.delete('/messages/:id', adminController.deleteMessage);

// ==================== REVIEW MODERATION ====================
router.get('/reviews', adminController.getAllReviews);
router.put('/reviews/:id/moderate', adminController.moderateReview);

// ==================== SYSTEM ====================
router.get('/settings', adminController.getSystemSettings);
router.post('/broadcast', adminController.sendBroadcast);

module.exports = router;
