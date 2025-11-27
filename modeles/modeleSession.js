const mongoose = require('mongoose');

const sessionSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, "L'utilisateur est requis"]
    },
    token: {
        type: String,
        required: true,
        unique: true
    },
    deviceInfo: {
        type: {
            type: String,
            default: 'unknown'
        },
        userAgent: String,
        platform: String,
        browser: String,
        browserVersion: String,
        os: String,
        osVersion: String,
        isMobile: {
            type: Boolean,
            default: false
        }
    },
    ipAddress: {
        type: String
    },
    location: {
        city: String,
        region: String,
        country: String,
        countryCode: String,
        coordinates: {
            lat: Number,
            lng: Number
        }
    },
    isActive: {
        type: Boolean,
        default: true
    },
    lastActivity: {
        type: Date,
        default: Date.now
    },
    expiresAt: {
        type: Date,
        required: true
    },
    revokedAt: {
        type: Date,
        default: null
    },
    revokedReason: {
        type: String,
        enum: ['user_logout', 'admin_revoke', 'security_concern', 'session_expired', 'password_changed'],
        default: null
    }
}, {
    timestamps: true
});

// Index pour des requêtes rapides
sessionSchema.index({ user: 1, isActive: 1 });
sessionSchema.index({ token: 1 });
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // TTL index

// Méthode statique pour créer une session
sessionSchema.statics.createSession = async function(userId, token, deviceInfo, ipAddress, expiresIn = 7 * 24 * 60 * 60 * 1000) {
    const session = new this({
        user: userId,
        token,
        deviceInfo,
        ipAddress,
        expiresAt: new Date(Date.now() + expiresIn)
    });
    return await session.save();
};

// Méthode statique pour révoquer une session
sessionSchema.statics.revokeSession = async function(sessionId, reason = 'user_logout') {
    return await this.findByIdAndUpdate(sessionId, {
        isActive: false,
        revokedAt: new Date(),
        revokedReason: reason
    });
};

// Méthode statique pour révoquer toutes les sessions d'un utilisateur
sessionSchema.statics.revokeAllUserSessions = async function(userId, exceptToken = null, reason = 'user_logout') {
    const query = { user: userId, isActive: true };
    if (exceptToken) {
        query.token = { $ne: exceptToken };
    }
    return await this.updateMany(query, {
        isActive: false,
        revokedAt: new Date(),
        revokedReason: reason
    });
};

// Méthode statique pour mettre à jour la dernière activité
sessionSchema.statics.updateActivity = async function(token) {
    return await this.findOneAndUpdate(
        { token, isActive: true },
        { lastActivity: new Date() }
    );
};

// Méthode statique pour vérifier si une session est valide
sessionSchema.statics.isValidSession = async function(token) {
    const session = await this.findOne({
        token,
        isActive: true,
        expiresAt: { $gt: new Date() }
    });
    return !!session;
};

module.exports = mongoose.model('Session', sessionSchema);
