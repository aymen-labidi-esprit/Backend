const express = require('express');
const router = express.Router();
const authController = require('../controller/authControllerEnhanced');
const { verifierToken } = require('../middleware/authMiddleware');
const { 
    loginLimiter, 
    registerLimiter, 
    passwordResetLimiter,
    uploadLimiter 
} = require('../middleware/rateLimiter');
const { uploaders, handleUploadError } = require('../services/uploadService');

// ==================== PUBLIC ROUTES ====================

// Registration
router.post('/register', registerLimiter, authController.register);
router.get('/verify-email/:token', authController.verifyEmail);
router.post('/resend-verification', registerLimiter, authController.resendVerification);

// Login
router.post('/login', loginLimiter, authController.login);

// Password reset
router.post('/forgot-password', passwordResetLimiter, authController.forgotPassword);
router.post('/reset-password/:token', passwordResetLimiter, authController.resetPassword);

// OAuth
router.post('/google', authController.googleAuth);
router.post('/facebook', authController.facebookAuth);

// ==================== PROTECTED ROUTES ====================
router.use(verifierToken);

// Logout
router.post('/logout', authController.logout);
router.post('/logout-all', authController.logoutAll);

// Profile
router.get('/profile', authController.getProfile);
router.put('/profile', authController.updateProfile);
router.put('/profile/avatar', 
    uploadLimiter,
    uploaders.avatar.single('avatar'),
    handleUploadError,
    authController.updateAvatar
);
router.delete('/profile/avatar', authController.deleteAvatar);
router.put('/profile/preferences', authController.updatePreferences);

// Two-Factor Authentication
router.post('/2fa/setup', authController.setup2FA);
router.post('/2fa/verify', authController.verify2FA);
router.post('/2fa/disable', authController.disable2FA);

// Sessions
router.get('/sessions', authController.getActiveSessions);
router.delete('/sessions/:sessionId', authController.revokeSession);

// Delete account
router.delete('/account', authController.deleteAccount);

module.exports = router;
