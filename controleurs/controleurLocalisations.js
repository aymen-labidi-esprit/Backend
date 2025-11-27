const Location = require('../models/location');
const Trottinette = require('../models/trottinette');
const User = require('../models/user');

// --- User Operations ---

exports.startLocation = async (req, res) => {
    try {
        const { scooterId, startLocation } = req.body; // Added startLocation
        const userId = req.utilisateur.id;

        const scooter = await Trottinette.findById(scooterId);
        if (!scooter) {
            return res.status(404).json({ statusCode: 404, message: 'Trottinette non trouvée' });
        }

        if (scooter.status !== 'AVAILABLE') {
            return res.status(400).json({ statusCode: 400, message: 'Trottinette non disponible' });
        }

        const rental = new Location({
            user: userId,
            trottinette: scooterId,
            startTime: new Date(),
            status: 'ONGOING',
            startLocation: startLocation || { lat: 0, lng: 0, address: 'Unknown' } // Default if missing
        });

        await rental.save();

        // Update User current ride
        await User.findByIdAndUpdate(userId, { currentRideId: rental._id });

        scooter.status = 'RENTED';
        await scooter.save();

        res.status(200).json(rental);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur', details: [error.message] });
    }
};

exports.endLocation = async (req, res) => {
    try {
        const { id } = req.params;
        const { endLocation, distance } = req.body; // Added endLocation, distance

        const rental = await Location.findById(id).populate('scooter');

        if (!rental) {
            return res.status(404).json({ statusCode: 404, message: 'Location non trouvée' });
        }

        if (rental.user.toString() !== req.utilisateur.id && req.utilisateur.role !== 'admin') {
            return res.status(403).json({ statusCode: 403, message: 'Accès refusé' });
        }

        if (rental.status !== 'ONGOING') {
            return res.status(400).json({ statusCode: 400, message: 'Location déjà terminée ou annulée' });
        }

        const endTime = new Date();
        const durationHours = (endTime - rental.startTime) / (1000 * 60 * 60);
        const durationMinutes = Math.round((endTime - rental.startTime) / (1000 * 60));

        const pricePerHour = rental.scooter.pricePerHour;
        const totalPrice = Math.max(durationHours * pricePerHour, pricePerHour / 4);

        rental.endTime = endTime;
        rental.totalPrice = parseFloat(totalPrice.toFixed(2));
        rental.cost = rental.totalPrice; // Alias
        rental.status = 'FINISHED';

        // New fields
        rental.duration = durationMinutes;
        rental.distance = distance || 0;
        if (endLocation) rental.endLocation = endLocation;

        await rental.save();

        // Clear User current ride
        await User.findByIdAndUpdate(rental.user, { currentRideId: null });

        await Trottinette.findByIdAndUpdate(rental.scooter._id, { status: 'AVAILABLE' });

        res.status(200).json(rental);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur', details: [error.message] });
    }
};

exports.getMyLocations = async (req, res) => {
    try {
        const rentals = await Location.find({ user: req.utilisateur.id }).populate('scooter').sort({ startTime: -1 });
        res.status(200).json(rentals);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

exports.getLocationDetails = async (req, res) => {
    try {
        const rental = await Location.findById(req.params.id).populate('scooter');
        if (!rental) return res.status(404).json({ statusCode: 404, message: 'Trajet non trouvé' });

        // Auth check
        if (rental.user.toString() !== req.utilisateur.id && req.utilisateur.role !== 'admin') {
            return res.status(403).json({ statusCode: 403, message: 'Accès refusé' });
        }

        res.status(200).json(rental);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// --- Admin Operations ---

exports.getAllLocations = async (req, res) => {
    try {
        const { status, userId, scooterId, startDate, endDate } = req.query;
        const filter = {};

        if (status) filter.status = status;
        if (userId) filter.user = userId;
        if (scooterId) filter.scooter = scooterId;
        if (startDate || endDate) {
            filter.startTime = {};
            if (startDate) filter.startTime.$gte = new Date(startDate);
            if (endDate) filter.startTime.$lte = new Date(endDate);
        }

        const rentals = await Location.find(filter)
            .populate('user', 'username email')
            .populate('scooter', 'model')
            .sort({ startTime: -1 });

        res.status(200).json(rentals);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};
