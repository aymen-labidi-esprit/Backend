const express = require('express');
const router = express.Router();
const locationController = require('../controller/locationController');
const { auth, exigerRole } = require('../middleware/auth');

// User
router.post('/start', auth, locationController.startLocation);
router.post('/end/:id', auth, locationController.endLocation);
router.get('/my', auth, locationController.getMyLocations);
router.get('/details/:id', auth, locationController.getLocationDetails); // New

// Admin
router.get('/', auth, exigerRole('admin'), locationController.getAllLocations);

module.exports = router;
