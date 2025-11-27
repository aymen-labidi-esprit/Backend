const express = require('express');
const router = express.Router();
const adminDashboardController = require('../controller/adminDashboardController');
const { auth, exigerRole } = require('../middleware/auth');

router.get('/summary', auth, exigerRole('admin'), adminDashboardController.getDashboardSummary);
router.get('/time-series', auth, exigerRole('admin'), adminDashboardController.getTimeSeries);

module.exports = router;
