const express = require('express');
const router = express.Router();
const messageController = require('../controller/messageControllerEnhanced');
const { verifierToken } = require('../middleware/authMiddleware');
const { messageLimiter, uploadLimiter, searchLimiter } = require('../middleware/rateLimiter');
const { uploaders, handleUploadError } = require('../services/uploadService');

// All routes require authentication
router.use(verifierToken);

// ==================== SEND MESSAGES ====================
router.post('/', messageLimiter, messageController.sendMessage);
router.post('/with-attachments', 
    uploadLimiter, 
    uploaders.messageAttachment.array('files', 5), 
    handleUploadError,
    messageController.sendMessageWithAttachments
);
router.post('/share-trottinette', messageLimiter, messageController.shareTrottinette);
router.post('/share-location', messageLimiter, messageController.shareLocation);

// ==================== REACTIONS ====================
router.post('/:messageId/react', messageController.reactToMessage);

// ==================== EDIT & DELETE ====================
router.put('/:messageId', messageController.editMessage);
router.delete('/:messageId', messageController.deleteMessage);

// ==================== THREADS ====================
router.get('/threads', messageController.getUserThreads);
router.get('/threads/:threadId', messageController.getThreadMessages);
router.put('/threads/:threadId/read', messageController.markAsRead);

// ==================== THREAD SETTINGS ====================
router.post('/threads/:threadId/mute', messageController.muteThread);
router.post('/threads/:threadId/unmute', messageController.unmuteThread);
router.post('/threads/:threadId/pin', messageController.togglePinThread);
router.post('/threads/:threadId/archive', messageController.toggleArchiveThread);

// ==================== SEARCH ====================
router.get('/search', searchLimiter, messageController.searchMessages);

// ==================== PINNED MESSAGES ====================
router.post('/:messageId/pin', messageController.pinMessage);
router.get('/threads/:threadId/pinned', messageController.getPinnedMessages);

// ==================== TYPING ====================
router.post('/typing', messageController.setTyping);

module.exports = router;
