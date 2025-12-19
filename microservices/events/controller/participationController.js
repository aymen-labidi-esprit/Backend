const Participation = require('../models/participation');

// POST /participation/add
async function addParticipation(req, res) {
  try {
    const p = new Participation(req.body);
    await p.save();
    res.status(201).send('Participation added successfully');
  } catch (error) {
    res.status(400).send(error);
  }
}

// GET /participation/show
async function getAllParticipations(req, res) {
  try {
    const participations = await Participation.find().populate('event');
    res.send(participations);
  } catch (error) {
    res.status(500).send(error);
  }
}

// GET /participation/showbyid/:id
async function getParticipationById(req, res) {
  try {
    const p = await Participation.findById(req.params.id).populate('event');
    if (!p) {
      return res.status(404).send('Participation not found');
    }
    res.send(p);
  } catch (error) {
    res.status(500).send(error);
  }
}

// GET /participation/byevent/:eventId
async function getParticipationsByEvent(req, res) {
  try {
    const participations = await Participation.find({ event: req.params.eventId });
    res.send(participations);
  } catch (error) {
    res.status(500).send(error);
  }
}

// GET /participation/count/:eventId
async function countByEvent(req, res) {
  try {
    const count = await Participation.countDocuments({ event: req.params.eventId });
    res.send({ eventId: req.params.eventId, count });
  } catch (error) {
    res.status(500).send(error);
  }
}

// DELETE /participation/delete/:id
async function deleteParticipation(req, res) {
  try {
    const deleted = await Participation.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).send('Participation not found');
    }
    res.send('Participation deleted successfully');
  } catch (error) {
    res.status(500).send(error);
  }
}


module.exports = {
  addParticipation,
  getAllParticipations,
  getParticipationById,
  getParticipationsByEvent,
  countByEvent,
  deleteParticipation
};

