const mongoose = require('mongoose');

// ==================== THREAD SCHEMA ====================
const threadSchema = new mongoose.Schema({
    // Participants
    participants: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    }],
    
    // Thread type
    type: {
        type: String,
        enum: ['private', 'group', 'support', 'system'],
        default: 'private'
    },
    
    // Group thread settings
    groupSettings: {
        name: {
            type: String,
            trim: true,
            maxlength: 100
        },
        description: {
            type: String,
            trim: true,
            maxlength: 500
        },
        avatar: String,
        admins: [{
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        }],
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        }
    },
    
    // Last message reference
    lastMessage: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Message'
    },
    
    // Last activity
    lastActivity: {
        type: Date,
        default: Date.now
    },
    
    // Unread counts per user
    unreadCounts: {
        type: Map,
        of: Number,
        default: new Map()
    },
    
    // User-specific settings
    userSettings: [{
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        nickname: String,  // Custom nickname for the other user
        isMuted: {
            type: Boolean,
            default: false
        },
        mutedUntil: Date,
        isPinned: {
            type: Boolean,
            default: false
        },
        pinnedAt: Date,
        isArchived: {
            type: Boolean,
            default: false
        },
        archivedAt: Date,
        notificationSound: {
            type: String,
            default: 'default'
        },
        customBackground: String,
        lastReadMessageId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Message'
        }
    }],
    
    // Pinned messages
    pinnedMessages: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Message'
    }],
    
    // Shared trottinettes in conversation
    sharedTrottinettes: [{
        trottinette: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Trottinette'
        },
        sharedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        sharedAt: Date
    }],
    
    // Thread status
    isActive: {
        type: Boolean,
        default: true
    },
    
    // Typing indicators (transient, managed via Socket.io but tracked here for API)
    typingUsers: [{
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        startedAt: Date
    }],
    
    // Metadata
    metadata: {
        totalMessages: {
            type: Number,
            default: 0
        },
        totalAttachments: {
            type: Number,
            default: 0
        },
        createdAt: Date
    }
}, {
    timestamps: true
});

// ==================== INDEXES ====================
threadSchema.index({ participants: 1 });
threadSchema.index({ lastActivity: -1 });
threadSchema.index({ 'userSettings.user': 1, 'userSettings.isArchived': 1 });
threadSchema.index({ type: 1, isActive: 1 });

// ==================== METHODS ====================

// Get user settings
threadSchema.methods.getUserSettings = function(userId) {
    const settings = this.userSettings.find(
        s => s.user.toString() === userId.toString()
    );
    return settings || {
        isMuted: false,
        isPinned: false,
        isArchived: false,
        notificationSound: 'default'
    };
};

// Update user settings
threadSchema.methods.updateUserSettings = async function(userId, updates) {
    const index = this.userSettings.findIndex(
        s => s.user.toString() === userId.toString()
    );
    
    if (index > -1) {
        Object.assign(this.userSettings[index], updates);
    } else {
        this.userSettings.push({ user: userId, ...updates });
    }
    
    return await this.save();
};

// Mute thread for user
threadSchema.methods.mute = async function(userId, duration = null) {
    const mutedUntil = duration ? new Date(Date.now() + duration) : null;
    return await this.updateUserSettings(userId, {
        isMuted: true,
        mutedUntil
    });
};

// Unmute thread for user
threadSchema.methods.unmute = async function(userId) {
    return await this.updateUserSettings(userId, {
        isMuted: false,
        mutedUntil: null
    });
};

// Pin thread for user
threadSchema.methods.pin = async function(userId) {
    return await this.updateUserSettings(userId, {
        isPinned: true,
        pinnedAt: new Date()
    });
};

// Unpin thread for user
threadSchema.methods.unpin = async function(userId) {
    return await this.updateUserSettings(userId, {
        isPinned: false,
        pinnedAt: null
    });
};

// Archive thread for user
threadSchema.methods.archive = async function(userId) {
    return await this.updateUserSettings(userId, {
        isArchived: true,
        archivedAt: new Date()
    });
};

// Unarchive thread for user
threadSchema.methods.unarchive = async function(userId) {
    return await this.updateUserSettings(userId, {
        isArchived: false,
        archivedAt: null
    });
};

// Add message to thread (update stats)
threadSchema.methods.addMessage = async function(messageId, hasAttachment = false) {
    this.lastMessage = messageId;
    this.lastActivity = new Date();
    this.metadata.totalMessages = (this.metadata.totalMessages || 0) + 1;
    if (hasAttachment) {
        this.metadata.totalAttachments = (this.metadata.totalAttachments || 0) + 1;
    }
    return await this.save();
};

// Increment unread count for user
threadSchema.methods.incrementUnread = async function(userId) {
    const current = this.unreadCounts.get(userId.toString()) || 0;
    this.unreadCounts.set(userId.toString(), current + 1);
    return await this.save();
};

// Reset unread count for user
threadSchema.methods.resetUnread = async function(userId) {
    this.unreadCounts.set(userId.toString(), 0);
    return await this.save();
};

// Share trottinette in thread
threadSchema.methods.shareTrottinette = async function(trottinetteId, userId) {
    this.sharedTrottinettes.push({
        trottinette: trottinetteId,
        sharedBy: userId,
        sharedAt: new Date()
    });
    return await this.save();
};

// ==================== STATICS ====================

// Find or create private thread
threadSchema.statics.findOrCreatePrivate = async function(userId1, userId2) {
    let thread = await this.findOne({
        type: 'private',
        participants: { $all: [userId1, userId2], $size: 2 }
    });
    
    if (!thread) {
        thread = new this({
            type: 'private',
            participants: [userId1, userId2],
            metadata: { createdAt: new Date() }
        });
        await thread.save();
    }
    
    return thread;
};

// Get user threads
threadSchema.statics.getUserThreads = async function(userId, options = {}) {
    const { includeArchived = false, page = 1, limit = 20 } = options;
    
    const query = {
        participants: userId,
        isActive: true
    };
    
    if (!includeArchived) {
        query['userSettings'] = {
            $not: {
                $elemMatch: {
                    user: userId,
                    isArchived: true
                }
            }
        };
    }
    
    return await this.find(query)
        .populate('participants', 'username email avatar status')
        .populate('lastMessage')
        .sort({ lastActivity: -1 })
        .skip((page - 1) * limit)
        .limit(limit);
};

// Get thread with full details
threadSchema.statics.getThreadDetails = async function(threadId, userId) {
    const thread = await this.findOne({
        _id: threadId,
        participants: userId
    })
    .populate('participants', 'username email avatar status lastLocation')
    .populate('lastMessage')
    .populate('pinnedMessages')
    .populate('sharedTrottinettes.trottinette', 'model status pricePerHour location')
    .populate('sharedTrottinettes.sharedBy', 'username');
    
    return thread;
};

// Create group thread
threadSchema.statics.createGroup = async function(creatorId, participantIds, name, description = '') {
    const allParticipants = [creatorId, ...participantIds];
    
    const thread = new this({
        type: 'group',
        participants: allParticipants,
        groupSettings: {
            name,
            description,
            admins: [creatorId],
            createdBy: creatorId
        },
        metadata: { createdAt: new Date() }
    });
    
    return await thread.save();
};

module.exports = mongoose.model('Thread', threadSchema);
