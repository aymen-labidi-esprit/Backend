const mongoose = require('mongoose');

const warehouseSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true, unique: true },
    address: { type: String, required: true, trim: true },
    location: {
        type: { type: String, enum: ['Point'], default: 'Point' },
        coordinates: { type: [Number], required: true }
    },
    phone: { 
        type: String, 
        required: true, 
        match: [/^\+216\d{8}$/, 'Numéro invalide. Format requis : +216xxxxxxxx'] 
    },
    maxCapacity: { type: Number, required: true, min: 1 },
    inventory: { type: Number, default: 0, min: 0 }
}, { timestamps: true });

warehouseSchema.index({ location: '2dsphere' });

module.exports = mongoose.model('Warehouse', warehouseSchema);