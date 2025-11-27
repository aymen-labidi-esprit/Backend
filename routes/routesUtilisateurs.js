const express = require('express');
const router = express.Router();
const userController = require('../controller/userController');
const { auth, exigerRole } = require('../middleware/auth');
const validateUser = require('../middleware/validateuserone');

// Auth
router.post('/register', validateUser, userController.register);
router.post('/login', userController.login);
router.post('/logout', auth, userController.logout);
router.get('/verify-email/:token', userController.verifyEmail);
router.post('/resend-verification', userController.resendVerification);

// Profile
router.get('/profil', auth, userController.getProfile);

// Portal (ScootAdmin Pro)
router.get('/portal', auth, userController.getUserPortal);

// Password Reset
router.post('/motdepasse/demander-reset', userController.requestPasswordReset);
router.post('/motdepasse/confirmer-reset', userController.confirmPasswordReset);

// Admin
router.get('/admin/dashboard', auth, exigerRole('admin'), userController.adminDashboard); // Legacy
router.post('/admin/:id/motdepasse', auth, exigerRole('admin'), userController.adminUpdatePassword);

// Admin User Management (ScootAdmin Pro)
router.get('/list', auth, exigerRole('admin'), userController.listUsers);
router.get('/:id', auth, exigerRole('admin'), userController.getUserDetails);
router.put('/:id', auth, exigerRole('admin'), userController.updateUser);
router.delete('/:id', auth, exigerRole('admin'), userController.deleteUser);

module.exports = router;