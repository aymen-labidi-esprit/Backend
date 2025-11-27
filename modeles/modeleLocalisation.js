const mongoose = require('mongoose');

const locationSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, "L'utilisateur est requis"]
    },
    trottinette: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Trottinette',
        required: [true, "La trottinette est requise"]
    },
    startTime: {
        type: Date,
        required: [true, "La date de début est requise"],
        default: Date.now
    },
    endTime: {
        type: Date
    },
    status: {
        type: String,
        enum: ['PENDING', 'ONGOING', 'FINISHED', 'CANCELLED'],
        default: 'ONGOING'
    },
    totalPrice: {
        type: Number
    },
    // ScootAdmin Pro Extensions (Ride concept)
    duration: {
        type: Number // in minutes
    },
    distance: {
        type: Number // in km
    },
    startLocation: {
        lat: Number,
        lng: Number,
        address: String
    },
    endLocation: {
        lat: Number,
        lng: Number,
        address: String
    },
    cost: { // Alias/Same as totalPrice, kept for explicit clarity if needed
        type: Number
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('Location', locationSchema);
