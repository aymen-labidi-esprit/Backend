const mongoose = require('mongoose');

const activityLogSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, "L'utilisateur est requis"]
    },
    action: {
        type: String,
        enum: [
            // Authentification
            'login',
            'login_failed',
            'logout',
            'register',
            '2fa_enabled',
            '2fa_disabled',
            
            // Compte
            'password_change',
            'password_reset_request',
            'password_reset_complete',
            'profile_update',
            'avatar_update',
            'email_verified',
            'email_change',
            'preferences_update',
            
            // Location
            'rental_started',
            'rental_ended',
            'rental_cancelled',
            
            // Avis
            'review_posted',
            'review_updated',
            'review_deleted',
            'review_reported',
            
            // Messages
            'message_sent',
            'thread_created',
            
            // Paiement
            'payment_made',
            'wallet_topup',
            'promo_used',
            
            // Admin
            'admin_action',
            'account_locked',
            'account_unlocked',
            'account_suspended',
            'account_deleted',
            
            // Sécurité
            'session_revoked',
            'all_sessions_revoked',
            'suspicious_activity',
            
            // Autres
            'data_export',
            'support_ticket_created'
        ],
        required: [true, "L'action est requise"]
    },
    description: {
        type: String,
        trim: true
    },
    metadata: {
        type: mongoose.Schema.Types.Mixed,
        default: {}
    },
    ipAddress: {
        type: String
    },
    userAgent: {
        type: String
    },
    location: {
        city: String,
        country: String
    },
    status: {
        type: String,
        enum: ['success', 'failure', 'pending'],
        default: 'success'
    },
    performedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null // Pour les actions admin sur un autre utilisateur
    },
    relatedEntity: {
        entityType: {
            type: String,
            enum: ['Location', 'Avis', 'Message', 'Trottinette', 'User', 'SupportTicket']
        },
        entityId: mongoose.Schema.Types.ObjectId
    }
}, {
    timestamps: true
});

// Index pour des requêtes rapides
activityLogSchema.index({ user: 1, action: 1, createdAt: -1 });
activityLogSchema.index({ user: 1, createdAt: -1 });
activityLogSchema.index({ action: 1, createdAt: -1 });
activityLogSchema.index({ ipAddress: 1 });

// Méthode statique pour logger une activité
activityLogSchema.statics.log = async function(userId, action, options = {}) {
    const log = new this({
        user: userId,
        action,
        description: options.description,
        metadata: options.metadata || {},
        ipAddress: options.ipAddress,
        userAgent: options.userAgent,
        location: options.location,
        status: options.status || 'success',
        performedBy: options.performedBy,
        relatedEntity: options.relatedEntity
    });
    return await log.save();
};

// Méthode statique pour obtenir l'historique récent
activityLogSchema.statics.getRecentActivity = async function(userId, limit = 20) {
    return await this.find({ user: userId })
        .sort({ createdAt: -1 })
        .limit(limit)
        .populate('performedBy', 'username email');
};

// Méthode statique pour détecter activité suspecte
activityLogSchema.statics.detectSuspiciousActivity = async function(userId, timeWindowMinutes = 30) {
    const timeAgo = new Date(Date.now() - timeWindowMinutes * 60 * 1000);
    
    const failedLogins = await this.countDocuments({
        user: userId,
        action: 'login_failed',
        createdAt: { $gte: timeAgo }
    });
    
    const uniqueIPs = await this.distinct('ipAddress', {
        user: userId,
        createdAt: { $gte: timeAgo }
    });
    
    return {
        failedLogins,
        uniqueIPCount: uniqueIPs.length,
        isSuspicious: failedLogins >= 5 || uniqueIPs.length >= 5
    };
};

module.exports = mongoose.model('ActivityLog', activityLogSchema);
