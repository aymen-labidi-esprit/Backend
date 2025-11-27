const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
    recipient: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, "Le destinataire est requis"]
    },
    type: {
        type: String,
        enum: [
            'message_received',
            'review_received',
            'review_response',
            'account_verified',
            'password_changed',
            'rental_started',
            'rental_ended',
            'payment_received',
            'promotion',
            'system_alert',
            'friend_request',
            'account_locked',
            'new_feature'
        ],
        required: [true, "Le type de notification est requis"]
    },
    title: {
        type: String,
        required: [true, "Le titre est requis"],
        trim: true,
        maxlength: 100
    },
    body: {
        type: String,
        required: [true, "Le contenu est requis"],
        trim: true,
        maxlength: 500
    },
    data: {
        type: mongoose.Schema.Types.Mixed,
        default: {}
    },
    read: {
        type: Boolean,
        default: false
    },
    readAt: {
        type: Date,
        default: null
    },
    actionUrl: {
        type: String,
        default: null
    },
    priority: {
        type: String,
        enum: ['low', 'medium', 'high', 'urgent'],
        default: 'medium'
    },
    expiresAt: {
        type: Date,
        default: null
    },
    icon: {
        type: String,
        default: 'bell'
    }
}, {
    timestamps: true
});

// Index pour des requêtes rapides
notificationSchema.index({ recipient: 1, read: 1, createdAt: -1 });
notificationSchema.index({ recipient: 1, type: 1 });
notificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Méthode statique pour créer une notification
notificationSchema.statics.createNotification = async function(recipientId, type, title, body, options = {}) {
    const notification = new this({
        recipient: recipientId,
        type,
        title,
        body,
        ...options
    });
    return await notification.save();
};

// Méthode statique pour marquer comme lue
notificationSchema.statics.markAsRead = async function(notificationId, userId) {
    return await this.findOneAndUpdate(
        { _id: notificationId, recipient: userId },
        { read: true, readAt: new Date() },
        { new: true }
    );
};

// Méthode statique pour compter les non lues
notificationSchema.statics.getUnreadCount = async function(userId) {
    return await this.countDocuments({ recipient: userId, read: false });
};

module.exports = mongoose.model('Notification', notificationSchema);
