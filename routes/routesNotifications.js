const express = require('express');
const router = express.Router();
const notificationController = require('../controller/notificationController');
const { auth } = require('../middleware/auth');

// Toutes les routes nécessitent une authentification
router.use(auth);

// Obtenir les notifications de l'utilisateur
router.get('/', notificationController.getUserNotifications);

// Obtenir le nombre de notifications non lues
router.get('/unread-count', notificationController.getUnreadCount);

// Marquer une notification comme lue
router.put('/:id/read', notificationController.markAsRead);

// Marquer toutes les notifications comme lues
router.put('/read-all', notificationController.markAllAsRead);

// Supprimer une notification
router.delete('/:id', notificationController.deleteNotification);

// Supprimer toutes les notifications lues
router.delete('/read', notificationController.deleteAllRead);

module.exports = router;
