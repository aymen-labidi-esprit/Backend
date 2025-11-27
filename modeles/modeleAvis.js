const mongoose = require('mongoose');

const avisSchema = new mongoose.Schema({
    auteur: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, "L'auteur est requis"]
    },
    cible: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, "La cible est requise"]
    },
    note: {
        type: Number,
        required: [true, "La note est requise"],
        min: 1,
        max: 5,
        validate: {
            validator: Number.isInteger,
            message: '{VALUE} n\'est pas un nombre entier'
        }
    },
    commentaire: {
        type: String,
        maxlength: 1000,
        trim: true
    },
    langue: {
        type: String,
        default: 'fr'
    },
    statut: {
        type: String,
        enum: ['PUBLISHED', 'REPORTED', 'HIDDEN', 'DELETED'],
        default: 'PUBLISHED'
    },
    // ScootAdmin Pro Extensions
    sentiment: {
        type: String,
        enum: ['Positif', 'Neutre', 'Négatif'],
        default: 'Neutre'
    },
    rideId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Rental'
    }
}, {
    timestamps: true
});

// Ensure unique review per user pair (or per ride if we want to change logic, but keeping user pair for now as per original spec)
avisSchema.index({ auteur: 1, cible: 1 }, { unique: true });

module.exports = mongoose.model('Avis', avisSchema);
