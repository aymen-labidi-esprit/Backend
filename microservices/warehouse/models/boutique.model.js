const mongoose = require('mongoose');

const boutiqueSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true, unique: true },
    address: { type: String, required: true, trim: true },
    location: {
        type: { type: String, enum: ['Point'], default: 'Point' },
        coordinates: { type: [Number], required: true }
    },
    openingHours: { type: String, required: true },
    phone: { 
        type: String, 
        required: true, 
        match: [/^\+216\d{8}$/, 'Numéro invalide. Format requis : +216xxxxxxxx'] 
    },
    inventory: { type: Number, default: 0, min: 0 },
    associatedWarehouse: { type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse', default: null }
}, { timestamps: true });

boutiqueSchema.index({ location: '2dsphere' });

module.exports = mongoose.model('Boutique', boutiqueSchema);