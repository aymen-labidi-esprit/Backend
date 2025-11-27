const Friendship = require('../models/friendship');
const User = require('../models/user');
const { createNotification } = require('./notificationController');

// ==================== FRIEND REQUESTS ====================

// Send friend request
exports.sendFriendRequest = async (req, res) => {
    try {
        const { userId } = req.params;
        const requesterId = req.utilisateur.id;
        
        if (userId === requesterId) {
            return res.status(400).json({ 
                statusCode: 400, 
                message: 'Vous ne pouvez pas vous ajouter vous-même' 
            });
        }
        
        // Check if user exists
        const recipient = await User.findById(userId);
        if (!recipient) {
            return res.status(404).json({ statusCode: 404, message: 'Utilisateur non trouvé' });
        }
        
        const friendship = await Friendship.sendRequest(requesterId, userId);
        
        // Notify recipient
        const requester = await User.findById(requesterId);
        await createNotification(
            userId,
            'friend_request',
            'Demande d\'ami',
            `${requester.username} vous a envoyé une demande d'ami`,
            { actionUrl: '/friends/requests', priority: 'medium' }
        );
        
        res.status(201).json({
            statusCode: 201,
            message: 'Demande d\'ami envoyée',
            friendship
        });
    } catch (error) {
        res.status(400).json({ statusCode: 400, message: error.message });
    }
};

// Accept friend request
exports.acceptFriendRequest = async (req, res) => {
    try {
        const { friendshipId } = req.params;
        const userId = req.utilisateur.id;
        
        const friendship = await Friendship.findOne({
            _id: friendshipId,
            recipient: userId,
            status: 'pending'
        });
        
        if (!friendship) {
            return res.status(404).json({ 
                statusCode: 404, 
                message: 'Demande non trouvée' 
            });
        }
        
        await friendship.accept();
        
        // Notify requester
        const user = await User.findById(userId);
        await createNotification(
            friendship.requester,
            'friend_request',
            'Demande acceptée',
            `${user.username} a accepté votre demande d'ami`,
            { priority: 'medium' }
        );
        
        res.status(200).json({
            message: 'Demande d\'ami acceptée',
            friendship
        });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Reject friend request
exports.rejectFriendRequest = async (req, res) => {
    try {
        const { friendshipId } = req.params;
        const userId = req.utilisateur.id;
        
        const friendship = await Friendship.findOne({
            _id: friendshipId,
            recipient: userId,
            status: 'pending'
        });
        
        if (!friendship) {
            return res.status(404).json({ statusCode: 404, message: 'Demande non trouvée' });
        }
        
        await friendship.reject();
        
        res.status(200).json({ message: 'Demande refusée' });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Cancel sent friend request
exports.cancelFriendRequest = async (req, res) => {
    try {
        const { friendshipId } = req.params;
        const userId = req.utilisateur.id;
        
        const friendship = await Friendship.findOneAndDelete({
            _id: friendshipId,
            requester: userId,
            status: 'pending'
        });
        
        if (!friendship) {
            return res.status(404).json({ statusCode: 404, message: 'Demande non trouvée' });
        }
        
        res.status(200).json({ message: 'Demande annulée' });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// ==================== FRIEND LIST ====================

// Get friends
exports.getFriends = async (req, res) => {
    try {
        const userId = req.utilisateur.id;
        const { page = 1, limit = 20 } = req.query;
        
        const friends = await Friendship.getFriends(userId, {
            page: parseInt(page),
            limit: parseInt(limit)
        });
        
        res.status(200).json(friends);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Get pending friend requests (received)
exports.getReceivedRequests = async (req, res) => {
    try {
        const userId = req.utilisateur.id;
        const requests = await Friendship.getPendingRequests(userId, 'received');
        
        res.status(200).json(requests);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Get sent friend requests
exports.getSentRequests = async (req, res) => {
    try {
        const userId = req.utilisateur.id;
        const requests = await Friendship.getPendingRequests(userId, 'sent');
        
        res.status(200).json(requests);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Remove friend
exports.removeFriend = async (req, res) => {
    try {
        const { userId } = req.params;
        const currentUserId = req.utilisateur.id;
        
        const friendship = await Friendship.findOneAndDelete({
            $or: [
                { requester: currentUserId, recipient: userId },
                { requester: userId, recipient: currentUserId }
            ],
            status: 'accepted'
        });
        
        if (!friendship) {
            return res.status(404).json({ statusCode: 404, message: 'Ami non trouvé' });
        }
        
        res.status(200).json({ message: 'Ami supprimé' });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// ==================== FRIENDSHIP STATUS ====================

// Get friendship status with a user
exports.getFriendshipStatus = async (req, res) => {
    try {
        const { userId } = req.params;
        const currentUserId = req.utilisateur.id;
        
        const status = await Friendship.getStatus(currentUserId, userId);
        
        res.status(200).json(status);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Get mutual friends
exports.getMutualFriends = async (req, res) => {
    try {
        const { userId } = req.params;
        const currentUserId = req.utilisateur.id;
        
        const mutuals = await Friendship.getMutualFriends(currentUserId, userId);
        
        res.status(200).json(mutuals);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Get friend count
exports.getFriendCount = async (req, res) => {
    try {
        const userId = req.params.userId || req.utilisateur.id;
        const count = await Friendship.countFriends(userId);
        
        res.status(200).json({ count });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// ==================== CLOSE FRIENDS ====================

// Toggle close friend
exports.toggleCloseFriend = async (req, res) => {
    try {
        const { userId } = req.params;
        const currentUserId = req.utilisateur.id;
        
        const friendship = await Friendship.findOne({
            $or: [
                { requester: currentUserId, recipient: userId },
                { requester: userId, recipient: currentUserId }
            ],
            status: 'accepted'
        });
        
        if (!friendship) {
            return res.status(404).json({ statusCode: 404, message: 'Ami non trouvé' });
        }
        
        const isRequester = friendship.requester.toString() === currentUserId;
        const currentValue = isRequester 
            ? friendship.isCloseFriend.requester 
            : friendship.isCloseFriend.recipient;
        
        await friendship.setCloseFriend(currentUserId, !currentValue);
        
        res.status(200).json({
            isCloseFriend: !currentValue,
            message: !currentValue ? 'Ajouté aux amis proches' : 'Retiré des amis proches'
        });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Get close friends
exports.getCloseFriends = async (req, res) => {
    try {
        const userId = req.utilisateur.id;
        const closeFriends = await Friendship.getCloseFriends(userId);
        
        // Format response
        const formatted = closeFriends.map(f => {
            const friend = f.requester._id.toString() === userId 
                ? f.recipient 
                : f.requester;
            return friend;
        });
        
        res.status(200).json(formatted);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// ==================== BLOCKING ====================

// Block user
exports.blockUser = async (req, res) => {
    try {
        const { userId } = req.params;
        const { reason } = req.body;
        const currentUserId = req.utilisateur.id;
        
        if (userId === currentUserId) {
            return res.status(400).json({ 
                statusCode: 400, 
                message: 'Vous ne pouvez pas vous bloquer vous-même' 
            });
        }
        
        // Find existing friendship or create one
        let friendship = await Friendship.findOne({
            $or: [
                { requester: currentUserId, recipient: userId },
                { requester: userId, recipient: currentUserId }
            ]
        });
        
        if (friendship) {
            await friendship.block(currentUserId, reason);
        } else {
            friendship = new Friendship({
                requester: currentUserId,
                recipient: userId,
                status: 'blocked',
                blockedBy: currentUserId,
                blockedAt: new Date(),
                blockReason: reason
            });
            await friendship.save();
        }
        
        res.status(200).json({ message: 'Utilisateur bloqué' });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Unblock user
exports.unblockUser = async (req, res) => {
    try {
        const { userId } = req.params;
        const currentUserId = req.utilisateur.id;
        
        const friendship = await Friendship.findOne({
            $or: [
                { requester: currentUserId, recipient: userId },
                { requester: userId, recipient: currentUserId }
            ],
            status: 'blocked',
            blockedBy: currentUserId
        });
        
        if (!friendship) {
            return res.status(404).json({ statusCode: 404, message: 'Utilisateur non bloqué' });
        }
        
        // Instead of unblocking to 'accepted', remove the friendship
        await Friendship.findByIdAndDelete(friendship._id);
        
        res.status(200).json({ message: 'Utilisateur débloqué' });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Get blocked users
exports.getBlockedUsers = async (req, res) => {
    try {
        const userId = req.utilisateur.id;
        const blocked = await Friendship.getBlockedUsers(userId);
        
        // Format response
        const formatted = blocked.map(b => {
            const blockedUser = b.requester._id.toString() === userId 
                ? b.recipient 
                : b.requester;
            return {
                user: blockedUser,
                blockedAt: b.blockedAt,
                reason: b.blockReason
            };
        });
        
        res.status(200).json(formatted);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Check if blocked
exports.isBlocked = async (req, res) => {
    try {
        const { userId } = req.params;
        const currentUserId = req.utilisateur.id;
        
        const isBlocked = await Friendship.isBlocked(currentUserId, userId);
        
        res.status(200).json({ isBlocked });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

module.exports = exports;
