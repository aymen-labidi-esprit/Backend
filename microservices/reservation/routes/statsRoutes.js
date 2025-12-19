// routes/statsRoutes.js
const express = require('express');
const router = express.Router();
const statsController = require('../controllers/statsController');

// Statistiques générales
router.get('/general', statsController.getGeneralStats);

// Statistiques par période
// Exemples: 
// - /api/stats/time?period=day
// - /api/stats/time?period=month&startDate=2025-01-01&endDate=2025-12-31
router.get('/time', statsController.getTimeBasedStats);


module.exports = router;