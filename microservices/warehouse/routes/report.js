const express = require('express');
const router = express.Router();
const reportController = require('../controllers/report.controller');

router.get('/inventory', reportController.generateInventoryReport);

module.exports = router;