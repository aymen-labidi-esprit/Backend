const express = require('express');
const router = express.Router();
const eventController = require('../controller/eventController');
const validateEvent = require('../middl/validateEvent');
// ⚠ on n'a PAS besoin de validateParticipation ici
// const validateParticipation = require('../middl/validateParticipation');

// CRUD évènement
router.post('/add', validateEvent.validate, eventController.addEvent);
router.get('/show', eventController.getAllEvents);
router.get('/showbyid/:id', eventController.getEventById);
router.put('/update/:id', validateEvent.validate, eventController.updateEvent);
router.delete('/delete/:id', eventController.deleteEvent);

// Métiers
router.get('/open', eventController.getOpenEvents);
router.get('/:id/participants', eventController.getParticipantsByEvent);

// ✅ IMPORTANT : plus de validateParticipation ici
router.post('/:id/register', eventController.registerToEvent);

// Stats
router.get('/:id/stats', eventController.getEventStats);

module.exports = router;
