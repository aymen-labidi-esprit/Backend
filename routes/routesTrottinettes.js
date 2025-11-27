const express = require('express');
const router = express.Router();
const trottinetteController = require('../controller/trottinetteController');
const { auth, exigerRole } = require('../middleware/auth');

// Public
router.get('/', trottinetteController.listTrottinettes);
router.get('/:id', trottinetteController.getTrottinette);

// Admin
router.post('/', auth, exigerRole('admin'), trottinetteController.createTrottinette);
router.put('/:id', auth, exigerRole('admin'), trottinetteController.updateTrottinette);
router.delete('/:id', auth, exigerRole('admin'), trottinetteController.deleteTrottinette);

module.exports = router;
