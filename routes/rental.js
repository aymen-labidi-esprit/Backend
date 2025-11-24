const express = require('express');
const router = express.Router();
const Rental = require('../models/rental');
const Scooter = require('../models/scooter');

// Rent a scooter
router.post('/rent', async (req, res) => {
    const { userId, scooterId } = req.body;
    try {
        const scooter = await Scooter.findById(scooterId);
        if (!scooter) return res.status(404).json({ message: 'Scooter not found' });
        if (scooter.status !== 'available') return res.status(400).json({ message: 'Scooter not available' });

        const rental = new Rental({
            user: userId,
            scooter: scooterId
        });

        scooter.status = 'rented';
        await scooter.save();
        const newRental = await rental.save();
        res.status(201).json(newRental);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

// Return a scooter
router.post('/return/:id', async (req, res) => {
    try {
        const rental = await Rental.findById(req.params.id);
        if (!rental) return res.status(404).json({ message: 'Rental not found' });
        if (rental.endTime) return res.status(400).json({ message: 'Rental already ended' });

        rental.endTime = Date.now();
        // Calculate cost (mock logic: 1 unit per minute)
        const duration = (rental.endTime - rental.startTime) / 60000; // minutes
        rental.cost = Math.ceil(duration);

        const scooter = await Scooter.findById(rental.scooter);
        if (scooter) {
            scooter.status = 'available';
            // Mock battery usage
            scooter.batteryLevel = Math.max(0, scooter.batteryLevel - Math.ceil(duration));
            await scooter.save();
        }

        await rental.save();
        res.json(rental);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// Get user rentals
router.get('/user/:userId', async (req, res) => {
    try {
        const rentals = await Rental.find({ user: req.params.userId }).populate('scooter');
        res.json(rentals);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

module.exports = router;
