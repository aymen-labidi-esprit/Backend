const mongoose = require('mongoose');

const rentalSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    scooter: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Scooter',
        required: true
    },
    startTime: {
        type: Date,
        default: Date.now
    },
    endTime: {
        type: Date
    },
    cost: {
        type: Number,
        default: 0
    }
}, { timestamps: true });

module.exports = mongoose.model('Rental', rentalSchema);
