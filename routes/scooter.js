const express = require('express');
const router = express.Router();
const Scooter = require('../models/scooter');

// Get all scooters
router.get('/', async (req, res) => {
    try {
        const scooters = await Scooter.find();
        res.json(scooters);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// Get one scooter
router.get('/:id', async (req, res) => {
    try {
        const scooter = await Scooter.findById(req.params.id);
        if (!scooter) return res.status(404).json({ message: 'Scooter not found' });
        res.json(scooter);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// Create scooter (for testing/admin)
router.post('/', async (req, res) => {
    const scooter = new Scooter({
        serialNumber: req.body.serialNumber,
        location: req.body.location
    });
    try {
        const newScooter = await scooter.save();
        res.status(201).json(newScooter);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

module.exports = router;
