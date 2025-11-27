const express = require('express');
const router = express.Router();
const appsController = require('../controller/appsController');
const { auth, exigerRole } = require('../middleware/auth');

// Admin
router.get('/admin/apps', auth, exigerRole('admin'), appsController.listApps);
router.post('/admin/apps', auth, exigerRole('admin'), appsController.createApp);
router.put('/admin/apps/:id', auth, exigerRole('admin'), appsController.updateApp);
router.post('/admin/apps/:id/revoke', auth, exigerRole('admin'), appsController.revokeApp);

// User
router.get('/user/apps', auth, appsController.getUserApps);
router.post('/user/apps/:appId/authorize', auth, appsController.authorizeApp);
router.post('/user/apps/:appId/revoke', auth, appsController.revokeUserApp);

module.exports = router;
