const Event = require('../models/event');
const Participation = require('../models/participation');

// POST /event/add
async function addEvent(req, res) {
  try {
    const newEvent = new Event(req.body);
    await newEvent.save();
    res.status(201).send('Event added successfully');
  } catch (error) {
    res.status(400).send(error);
  }
}

// GET /event/show
async function getAllEvents(req, res) {
  try {
    const events = await Event.find();
    res.send(events);
  } catch (error) {
    res.status(500).send(error);
  }
}

// GET /event/showbyid/:id
async function getEventById(req, res) {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) {
      return res.status(404).send('Event not found');
    }
    res.send(event);
  } catch (error) {
    res.status(500).send(error);
  }
}

// PUT /event/update/:id
async function updateEvent(req, res) {
  try {
    const updated = await Event.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true }
    );
    if (!updated) {
      return res.status(404).send('Event not found');
    }
    res.send(updated);
  } catch (error) {
    res.status(400).send(error);
  }
}

// DELETE /event/delete/:id
async function deleteEvent(req, res) {
  try {
    const deleted = await Event.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).send('Event not found');
    }
    res.send('Event deleted successfully');
  } catch (error) {
    res.status(500).send(error);
  }
}

// GET /event/open
async function getOpenEvents(req, res) {
  try {
    const events = await Event.find({ status: 'OPEN' });
    res.send(events);
  } catch (error) {
    res.status(500).send(error);
  }
}

// GET /event/:id/participants
async function getParticipantsByEvent(req, res) {
  try {
    const participants = await Participation.find({ event: req.params.id });
    res.send(participants);
  } catch (error) {
    res.status(500).send(error);
  }
}

// ✅ MÉTIER : POST /event/:id/register
// Inscrire un participant à un évènement avec contrôle de capacité
async function registerToEvent(req, res) {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) {
      return res.status(404).send('Event not found');
    }

    // compter les participations existantes
    const currentCount = await Participation.countDocuments({ event: event._id });

    if (event.capacity && currentCount >= event.capacity) {
      return res.status(400).send('No more places available for this event');
    }

    const participation = new Participation({
      event: event._id,               // ⚠️ pris depuis params, PAS du body
      fullName: req.body.fullName,
      email: req.body.email,
      status: 'CONFIRMED'
    });

    await participation.save();
    res.status(201).send('Participation added successfully');
  } catch (error) {
    res.status(400).send(error);
  }
}
// ✅ MÉTIER : GET /event/:id/STATS

// GET /event/:id/stats
async function getEventStats(req, res) {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) {
      return res.status(404).send('Event not found');
    }

    const registeredCount = await Participation.countDocuments({ event: event._id });

    const capacity = event.capacity || 0;
    const remainingPlaces = capacity > 0 ? Math.max(capacity - registeredCount, 0) : null;

    const isFull = capacity > 0 && registeredCount >= capacity;

    res.send({
      eventId: event._id,
      title: event.title,
      capacity,
      registeredCount,
      remainingPlaces,
      isFull
    });
  } catch (error) {
    res.status(500).send(error);
  }
}

module.exports = {
  addEvent,
  getAllEvents,
  getEventById,
  updateEvent,
  deleteEvent,
  getOpenEvents,
  getParticipantsByEvent,
  registerToEvent,
  getEventStats
};
