const express = require('express');
const router = express.Router();
const participationController = require('../controller/participationController');
const validateParticipation = require('../middl/validateParticipation');

// CRUD participation
router.post('/add', validateParticipation.validate, participationController.addParticipation);
router.get('/show', participationController.getAllParticipations);
router.get('/showbyid/:id', participationController.getParticipationById);
router.get('/byevent/:eventId', participationController.getParticipationsByEvent);
router.get('/count/:eventId', participationController.countByEvent);
router.delete('/delete/:id', participationController.deleteParticipation);




module.exports = router;


