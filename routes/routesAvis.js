const express = require('express');
const router = express.Router();
const avisController = require('../controller/avisController');
const { auth, exigerRole } = require('../middleware/auth');
const validateAvis = require('../middleware/validateAvis');

// Public or Auth? Spec says public for list, auth for create
router.get('/user/:userId', avisController.getUserAvis);
router.get('/user/:userId/stats', avisController.getUserStats);

// Auth
router.post('/', auth, validateAvis, avisController.createOrUpdateAvis);
router.post('/:id/report', auth, avisController.reportAvis);

// Admin
router.post('/:id/moderate', auth, exigerRole('admin'), avisController.moderateAvis);
router.get('/admin/all', auth, exigerRole('admin'), avisController.getAllAvis);

module.exports = router;
