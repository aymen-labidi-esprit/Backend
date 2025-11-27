const express = require('express');
const router = express.Router();
const supportController = require('../controller/supportController');
const { auth, exigerRole } = require('../middleware/auth');

// Routes utilisateur
router.post('/tickets', auth, supportController.createTicket);
router.get('/tickets', auth, supportController.getUserTickets);
router.get('/tickets/:id', auth, supportController.getTicketDetails);
router.post('/tickets/:id/message', auth, supportController.addMessage);
router.post('/tickets/:id/rate', auth, supportController.rateTicket);

// Routes admin
router.get('/admin/tickets', auth, exigerRole('admin'), supportController.getAllTickets);
router.put('/admin/tickets/:id/assign', auth, exigerRole('admin'), supportController.assignTicket);
router.put('/admin/tickets/:id/status', auth, exigerRole('admin'), supportController.updateTicketStatus);

module.exports = router;
