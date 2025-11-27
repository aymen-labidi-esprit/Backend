const express = require('express');
const router = express.Router();
const friendshipController = require('../controller/friendshipController');
const { verifierToken } = require('../middleware/authMiddleware');
const { apiLimiter } = require('../middleware/rateLimiter');

// All routes require authentication
router.use(verifierToken);
router.use(apiLimiter);

// ==================== FRIEND REQUESTS ====================
router.post('/request/:userId', friendshipController.sendFriendRequest);
router.post('/accept/:friendshipId', friendshipController.acceptFriendRequest);
router.post('/reject/:friendshipId', friendshipController.rejectFriendRequest);
router.delete('/cancel/:friendshipId', friendshipController.cancelFriendRequest);

// ==================== FRIEND LIST ====================
router.get('/', friendshipController.getFriends);
router.get('/requests/received', friendshipController.getReceivedRequests);
router.get('/requests/sent', friendshipController.getSentRequests);
router.delete('/:userId', friendshipController.removeFriend);

// ==================== FRIENDSHIP STATUS ====================
router.get('/status/:userId', friendshipController.getFriendshipStatus);
router.get('/mutual/:userId', friendshipController.getMutualFriends);
router.get('/count/:userId?', friendshipController.getFriendCount);

// ==================== CLOSE FRIENDS ====================
router.post('/close/:userId', friendshipController.toggleCloseFriend);
router.get('/close', friendshipController.getCloseFriends);

// ==================== BLOCKING ====================
router.post('/block/:userId', friendshipController.blockUser);
router.post('/unblock/:userId', friendshipController.unblockUser);
router.get('/blocked', friendshipController.getBlockedUsers);
router.get('/is-blocked/:userId', friendshipController.isBlocked);

module.exports = router;
