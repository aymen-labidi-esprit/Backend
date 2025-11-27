const mongoose = require('mongoose');

const connectedAppSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, "Le nom est requis"],
        trim: true
    },
    description: {
        type: String,
        trim: true
    },
    clientId: {
        type: String,
        required: [true, "L'ID client est requis"],
        unique: true
    },
    clientSecret: {
        type: String,
        required: [true, "Le secret client est requis"] // Should be hashed in production
    },
    status: {
        type: String,
        enum: ['Actif', 'Révoqué'],
        default: 'Actif'
    },
    type: {
        type: String,
        enum: ['Interne', 'Partenaire', 'Public'],
        default: 'Public'
    },
    scopes: [{
        type: String,
        enum: [
            'read:users', 'write:users',
            'read:rides', 'write:rides',
            'read:billing',
            'read:messages', 'write:messages',
            'read:reviews', 'write:reviews'
        ]
    }],
    icon: {
        type: String // URL or base64
    }
}, {
    timestamps: { createdAt: 'createdDate', updatedAt: 'updatedAt' }
});

module.exports = mongoose.model('ConnectedApp', connectedAppSchema);
