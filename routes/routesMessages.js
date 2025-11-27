const express = require('express');
const router = express.Router();
const messageController = require('../controller/messageController');
const { auth, exigerRole } = require('../middleware/auth');

// User
router.post('/send', auth, messageController.sendMessage);
router.get('/threads', auth, messageController.getUserThreads);
router.get('/threads/:threadId', auth, messageController.getThreadMessages);
router.put('/read', auth, messageController.markAsRead);

// Admin Routes
router.get('/admin/chats', auth, exigerRole('admin'), messageController.getAdminChatSessions);
router.get('/admin/chats/:userId', auth, exigerRole('admin'), messageController.getAdminUserChat);

module.exports = router;
