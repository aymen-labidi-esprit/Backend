const Trottinette = require('../models/trottinette');

exports.listTrottinettes = async (req, res) => {
    try {
        const { status } = req.query;
        const filter = {};
        if (status) filter.status = status;

        const scooters = await Trottinette.find(filter);
        res.status(200).json(scooters);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

exports.getTrottinette = async (req, res) => {
    try {
        const scooter = await Trottinette.findById(req.params.id);
        if (!scooter) {
            return res.status(404).json({ statusCode: 404, message: 'Trottinette non trouvé' });
        }
        res.status(200).json(scooter);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

exports.createTrottinette = async (req, res) => {
    try {
        const { model, description, pricePerHour, location } = req.body;

        if (!model || !pricePerHour) {
            return res.status(400).json({ statusCode: 400, message: 'Modèle et prix requis' });
        }

        const newTrottinette = new Trottinette({
            model,
            description,
            pricePerHour,
            location,
            status: 'AVAILABLE'
        });

        await newTrottinette.save();
        res.status(201).json(newTrottinette);
    } catch (error) {
        console.error(error);
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

exports.updateTrottinette = async (req, res) => {
    try {
        const updatedTrottinette = await Trottinette.findByIdAndUpdate(req.params.id, req.body, { new: true });
        if (!updatedTrottinette) {
            return res.status(404).json({ statusCode: 404, message: 'Trottinette non trouvé' });
        }
        res.status(200).json(updatedTrottinette);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

exports.deleteTrottinette = async (req, res) => {
    try {
        const deletedTrottinette = await Trottinette.findByIdAndDelete(req.params.id);
        if (!deletedTrottinette) {
            return res.status(404).json({ statusCode: 404, message: 'Trottinette non trouvé' });
        }
        res.status(200).json({ statusCode: 200, message: 'Trottinette supprimé' });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};
