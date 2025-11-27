const mongoose = require('mongoose');

// ==================== FRIENDSHIP SCHEMA ====================
const friendshipSchema = new mongoose.Schema({
    // The user who sent the friend request
    requester: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    
    // The user who received the friend request
    recipient: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    
    // Friendship status
    status: {
        type: String,
        enum: ['pending', 'accepted', 'rejected', 'blocked'],
        default: 'pending'
    },
    
    // Who blocked (if status is blocked)
    blockedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null
    },
    
    // Block reason
    blockReason: {
        type: String,
        maxlength: 500
    },
    
    // Friendship metadata
    acceptedAt: {
        type: Date,
        default: null
    },
    
    rejectedAt: {
        type: Date,
        default: null
    },
    
    blockedAt: {
        type: Date,
        default: null
    },
    
    // Notes (private to each user)
    requesterNotes: {
        type: String,
        maxlength: 200
    },
    recipientNotes: {
        type: String,
        maxlength: 200
    },
    
    // Close friend (favorites)
    isCloseFriend: {
        requester: { type: Boolean, default: false },
        recipient: { type: Boolean, default: false }
    },
    
    // Interaction stats
    stats: {
        messagesExchanged: { type: Number, default: 0 },
        ridesShared: { type: Number, default: 0 },
        lastInteraction: Date
    }
}, {
    timestamps: true
});

// ==================== INDEXES ====================
friendshipSchema.index({ requester: 1, recipient: 1 }, { unique: true });
friendshipSchema.index({ requester: 1, status: 1 });
friendshipSchema.index({ recipient: 1, status: 1 });
friendshipSchema.index({ status: 1, createdAt: -1 });

// ==================== PRE-SAVE ====================
friendshipSchema.pre('save', function(next) {
    // Prevent self-friendship
    if (this.requester.toString() === this.recipient.toString()) {
        next(new Error('Cannot create friendship with yourself'));
    }
    next();
});

// ==================== METHODS ====================

// Accept friend request
friendshipSchema.methods.accept = async function() {
    this.status = 'accepted';
    this.acceptedAt = new Date();
    return await this.save();
};

// Reject friend request
friendshipSchema.methods.reject = async function() {
    this.status = 'rejected';
    this.rejectedAt = new Date();
    return await this.save();
};

// Block user
friendshipSchema.methods.block = async function(blockerId, reason = null) {
    this.status = 'blocked';
    this.blockedBy = blockerId;
    this.blockedAt = new Date();
    if (reason) this.blockReason = reason;
    return await this.save();
};

// Unblock user
friendshipSchema.methods.unblock = async function() {
    this.status = 'accepted';
    this.blockedBy = null;
    this.blockedAt = null;
    this.blockReason = null;
    return await this.save();
};

// Mark as close friend
friendshipSchema.methods.setCloseFriend = async function(userId, isClose) {
    if (this.requester.toString() === userId.toString()) {
        this.isCloseFriend.requester = isClose;
    } else {
        this.isCloseFriend.recipient = isClose;
    }
    return await this.save();
};

// Update interaction stats
friendshipSchema.methods.recordInteraction = async function(type = 'message') {
    this.stats.lastInteraction = new Date();
    if (type === 'message') {
        this.stats.messagesExchanged = (this.stats.messagesExchanged || 0) + 1;
    } else if (type === 'ride') {
        this.stats.ridesShared = (this.stats.ridesShared || 0) + 1;
    }
    return await this.save();
};

// ==================== STATICS ====================

// Send friend request
friendshipSchema.statics.sendRequest = async function(requesterId, recipientId) {
    // Check if friendship already exists
    const existing = await this.findOne({
        $or: [
            { requester: requesterId, recipient: recipientId },
            { requester: recipientId, recipient: requesterId }
        ]
    });
    
    if (existing) {
        if (existing.status === 'blocked') {
            throw new Error('Vous ne pouvez pas envoyer de demande à cet utilisateur');
        }
        if (existing.status === 'accepted') {
            throw new Error('Vous êtes déjà amis');
        }
        if (existing.status === 'pending') {
            throw new Error('Une demande est déjà en attente');
        }
        if (existing.status === 'rejected') {
            // Allow re-sending after rejection
            existing.status = 'pending';
            existing.requester = requesterId;
            existing.recipient = recipientId;
            existing.rejectedAt = null;
            return await existing.save();
        }
    }
    
    const friendship = new this({
        requester: requesterId,
        recipient: recipientId
    });
    
    return await friendship.save();
};

// Get friends of a user
friendshipSchema.statics.getFriends = async function(userId, options = {}) {
    const { status = 'accepted', page = 1, limit = 20 } = options;
    
    const friendships = await this.find({
        $or: [{ requester: userId }, { recipient: userId }],
        status
    })
    .populate('requester', 'username email avatar status lastLocation')
    .populate('recipient', 'username email avatar status lastLocation')
    .sort({ acceptedAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit);
    
    // Return the other user in each friendship
    return friendships.map(f => {
        const friend = f.requester._id.toString() === userId.toString() 
            ? f.recipient 
            : f.requester;
        return {
            friendship: f,
            friend,
            isCloseFriend: f.requester._id.toString() === userId.toString()
                ? f.isCloseFriend.requester
                : f.isCloseFriend.recipient
        };
    });
};

// Get pending friend requests
friendshipSchema.statics.getPendingRequests = async function(userId, type = 'received') {
    const query = { status: 'pending' };
    
    if (type === 'received') {
        query.recipient = userId;
    } else {
        query.requester = userId;
    }
    
    return await this.find(query)
        .populate('requester', 'username email avatar')
        .populate('recipient', 'username email avatar')
        .sort({ createdAt: -1 });
};

// Check friendship status between two users
friendshipSchema.statics.getStatus = async function(userId1, userId2) {
    const friendship = await this.findOne({
        $or: [
            { requester: userId1, recipient: userId2 },
            { requester: userId2, recipient: userId1 }
        ]
    });
    
    if (!friendship) {
        return { status: 'none', friendship: null };
    }
    
    return {
        status: friendship.status,
        friendship,
        isRequester: friendship.requester.toString() === userId1.toString(),
        isBlockedByMe: friendship.blockedBy?.toString() === userId1.toString()
    };
};

// Check if user is blocked
friendshipSchema.statics.isBlocked = async function(userId1, userId2) {
    const friendship = await this.findOne({
        $or: [
            { requester: userId1, recipient: userId2 },
            { requester: userId2, recipient: userId1 }
        ],
        status: 'blocked'
    });
    
    return !!friendship;
};

// Get blocked users
friendshipSchema.statics.getBlockedUsers = async function(userId) {
    return await this.find({
        $or: [{ requester: userId }, { recipient: userId }],
        status: 'blocked',
        blockedBy: userId
    })
    .populate('requester', 'username email')
    .populate('recipient', 'username email');
};

// Get close friends
friendshipSchema.statics.getCloseFriends = async function(userId) {
    return await this.find({
        $or: [
            { requester: userId, 'isCloseFriend.requester': true },
            { recipient: userId, 'isCloseFriend.recipient': true }
        ],
        status: 'accepted'
    })
    .populate('requester', 'username email avatar')
    .populate('recipient', 'username email avatar');
};

// Count friends
friendshipSchema.statics.countFriends = async function(userId) {
    return await this.countDocuments({
        $or: [{ requester: userId }, { recipient: userId }],
        status: 'accepted'
    });
};

// Get mutual friends
friendshipSchema.statics.getMutualFriends = async function(userId1, userId2) {
    // Get friends of user1
    const friends1 = await this.find({
        $or: [{ requester: userId1 }, { recipient: userId1 }],
        status: 'accepted'
    });
    
    const friendIds1 = friends1.map(f => 
        f.requester.toString() === userId1.toString() 
            ? f.recipient.toString() 
            : f.requester.toString()
    );
    
    // Find mutual friends
    const mutuals = await this.find({
        $or: [
            { requester: userId2, recipient: { $in: friendIds1 } },
            { recipient: userId2, requester: { $in: friendIds1 } }
        ],
        status: 'accepted'
    })
    .populate('requester', 'username email avatar')
    .populate('recipient', 'username email avatar');
    
    return mutuals.map(f => 
        f.requester._id.toString() === userId2.toString() ? f.recipient : f.requester
    );
};

module.exports = mongoose.model('Friendship', friendshipSchema);
