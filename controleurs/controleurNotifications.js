const Notification = require('../models/notification');

// Obtenir les notifications de l'utilisateur
exports.getUserNotifications = async (req, res) => {
    try {
        const userId = req.utilisateur.id;
        const { page = 1, limit = 20, unreadOnly = false } = req.query;
        
        const query = { recipient: userId };
        if (unreadOnly === 'true') {
            query.read = false;
        }
        
        const notifications = await Notification.find(query)
            .sort({ createdAt: -1 })
            .skip((page - 1) * limit)
            .limit(parseInt(limit));
        
        const total = await Notification.countDocuments(query);
        const unreadCount = await Notification.countDocuments({ recipient: userId, read: false });
        
        res.status(200).json({
            notifications,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total,
                pages: Math.ceil(total / limit)
            },
            unreadCount
        });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur', details: [error.message] });
    }
};

// Marquer une notification comme lue
exports.markAsRead = async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.utilisateur.id;
        
        const notification = await Notification.findOneAndUpdate(
            { _id: id, recipient: userId },
            { read: true, readAt: new Date() },
            { new: true }
        );
        
        if (!notification) {
            return res.status(404).json({ statusCode: 404, message: 'Notification non trouvée' });
        }
        
        res.status(200).json(notification);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Marquer toutes les notifications comme lues
exports.markAllAsRead = async (req, res) => {
    try {
        const userId = req.utilisateur.id;
        
        await Notification.updateMany(
            { recipient: userId, read: false },
            { read: true, readAt: new Date() }
        );
        
        res.status(200).json({ message: 'Toutes les notifications ont été marquées comme lues' });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Supprimer une notification
exports.deleteNotification = async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.utilisateur.id;
        
        const notification = await Notification.findOneAndDelete({
            _id: id,
            recipient: userId
        });
        
        if (!notification) {
            return res.status(404).json({ statusCode: 404, message: 'Notification non trouvée' });
        }
        
        res.status(200).json({ message: 'Notification supprimée' });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Supprimer toutes les notifications lues
exports.deleteAllRead = async (req, res) => {
    try {
        const userId = req.utilisateur.id;
        
        await Notification.deleteMany({ recipient: userId, read: true });
        
        res.status(200).json({ message: 'Notifications lues supprimées' });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Obtenir le nombre de notifications non lues
exports.getUnreadCount = async (req, res) => {
    try {
        const userId = req.utilisateur.id;
        const count = await Notification.getUnreadCount(userId);
        
        res.status(200).json({ unreadCount: count });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// --- Fonctions utilitaires pour créer des notifications ---

// Créer une notification (utilisé par d'autres contrôleurs)
exports.createNotification = async (recipientId, type, title, body, options = {}) => {
    try {
        const notification = await Notification.createNotification(
            recipientId,
            type,
            title,
            body,
            options
        );
        
        // Émettre via Socket.io si disponible
        if (global.io) {
            global.io.to(recipientId.toString()).emit('new_notification', notification);
        }
        
        return notification;
    } catch (error) {
        console.error('Erreur création notification:', error);
        return null;
    }
};

// Templates de notifications
exports.notifyMessageReceived = async (recipientId, senderName) => {
    return exports.createNotification(
        recipientId,
        'message_received',
        'Nouveau message',
        `${senderName} vous a envoyé un message`,
        { priority: 'medium', actionUrl: '/messages' }
    );
};

exports.notifyReviewReceived = async (recipientId, authorName, rating) => {
    return exports.createNotification(
        recipientId,
        'review_received',
        'Nouvel avis',
        `${authorName} vous a laissé un avis ${rating}/5`,
        { priority: 'medium', actionUrl: '/profile/reviews' }
    );
};

exports.notifyAccountVerified = async (recipientId) => {
    return exports.createNotification(
        recipientId,
        'account_verified',
        'Compte vérifié',
        'Votre adresse email a été vérifiée avec succès',
        { priority: 'high' }
    );
};

exports.notifyRentalStarted = async (recipientId, scooterModel) => {
    return exports.createNotification(
        recipientId,
        'rental_started',
        'Location démarrée',
        `Votre location de ${scooterModel} a commencé. Bonne route !`,
        { priority: 'high' }
    );
};

exports.notifyRentalEnded = async (recipientId, duration, cost) => {
    return exports.createNotification(
        recipientId,
        'rental_ended',
        'Location terminée',
        `Location terminée : ${duration} min, ${cost}€`,
        { priority: 'medium', actionUrl: '/rentals' }
    );
};
