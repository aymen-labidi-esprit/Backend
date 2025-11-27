const mongoose = require('mongoose');

const trottinetteSchema = new mongoose.Schema({
    model: {
        type: String,
        required: [true, "Le modèle est requis"],
        trim: true
    },
    description: {
        type: String,
        trim: true
    },
    status: {
        type: String,
        enum: ['AVAILABLE', 'RENTED', 'MAINTENANCE'],
        default: 'AVAILABLE'
    },
    pricePerHour: {
        type: Number,
        required: [true, "Le prix par heure est requis"],
        min: 0
    },
    location: {
        lat: { type: Number },
        lng: { type: Number }
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('Trottinette', trottinetteSchema);
