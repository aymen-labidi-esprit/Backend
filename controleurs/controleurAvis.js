const Avis = require('../models/avis');
const User = require('../models/user');

// Helper to determine sentiment (Mock AI)
const determineSentiment = (note, comment) => {
    if (note >= 4) return 'Positif';
    if (note <= 2) return 'Négatif';
    return 'Neutre';
};

exports.createOrUpdateAvis = async (req, res) => {
    try {
        const { cible, note, commentaire, rideId } = req.body;
        const auteur = req.utilisateur.id;

        if (cible === auteur) {
            return res.status(400).json({ statusCode: 400, message: 'Vous ne pouvez pas vous noter vous-même' });
        }

        let avis = await Avis.findOne({ auteur, cible });

        const sentiment = determineSentiment(note, commentaire);

        if (avis) {
            avis.note = note;
            avis.commentaire = commentaire;
            avis.statut = 'PUBLISHED';
            avis.sentiment = sentiment;
            if (rideId) avis.rideId = rideId;
            avis.updatedAt = new Date();
        } else {
            avis = new Avis({
                auteur,
                cible,
                note,
                commentaire,
                statut: 'PUBLISHED',
                sentiment,
                rideId
            });
        }

        await avis.save();
        res.status(200).json(avis);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur', details: [error.message] });
    }
};

exports.getUserAvis = async (req, res) => {
    try {
        const { userId } = req.params;
        const avisList = await Avis.find({
            cible: userId,
            statut: { $in: ['PUBLISHED', 'REPORTED'] }
        })
            .populate('auteur', 'username email')
            .sort({ createdAt: -1 });

        res.status(200).json(avisList);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

exports.getUserStats = async (req, res) => {
    try {
        const { userId } = req.params;
        const avisList = await Avis.find({
            cible: userId,
            statut: { $in: ['PUBLISHED', 'REPORTED'] }
        });

        const total = avisList.length;
        const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
        const sentimentDist = { Positif: 0, Neutre: 0, Négatif: 0 };
        let sum = 0;

        avisList.forEach(a => {
            distribution[a.note]++;
            sum += a.note;
            if (a.sentiment) sentimentDist[a.sentiment]++;
        });

        const moyenne = total > 0 ? (sum / total).toFixed(1) : 0;

        res.status(200).json({
            moyenne: parseFloat(moyenne),
            total,
            distribution,
            sentimentDistribution: sentimentDist
        });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

exports.reportAvis = async (req, res) => {
    try {
        const { id } = req.params;
        await Avis.findByIdAndUpdate(id, { statut: 'REPORTED' });
        res.status(200).json({ statusCode: 200, message: 'Avis signalé' });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

exports.moderateAvis = async (req, res) => {
    try {
        const { id } = req.params;
        const { action } = req.body; // HIDDEN or DELETED

        if (!['HIDDEN', 'DELETED'].includes(action)) {
            return res.status(400).json({ statusCode: 400, message: 'Action invalide' });
        }

        const avis = await Avis.findByIdAndUpdate(id, { statut: action }, { new: true });
        res.status(200).json(avis);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

exports.getAllAvis = async (req, res) => {
    try {
        const avisList = await Avis.find()
            .populate('auteur', 'username email')
            .populate('cible', 'username email')
            .sort({ createdAt: -1 });
        res.status(200).json(avisList);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};
