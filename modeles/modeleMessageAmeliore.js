const mongoose = require('mongoose');

// ==================== MESSAGE SCHEMA ====================
const messageSchema = new mongoose.Schema({
    sender: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, "L'expéditeur est requis"]
    },
    receiver: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, "Le destinataire est requis"]
    },
    thread: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Thread',
        required: [true, "Le fil de discussion est requis"]
    },
    
    // Message content
    content: {
        type: String,
        trim: true,
        maxlength: 5000
    },
    
    // Message type
    messageType: {
        type: String,
        enum: ['text', 'image', 'file', 'audio', 'video', 'system', 'trottinette', 'location', 'contact'],
        default: 'text'
    },
    
    // File attachments
    attachments: [{
        filename: { type: String, required: true },
        originalName: String,
        url: { type: String, required: true },
        mimeType: String,
        size: Number,
        thumbnailUrl: String,
        duration: Number,  // For audio/video
        dimensions: {
            width: Number,
            height: Number
        }
    }],
    
    // Shared trottinette
    sharedTrottinette: {
        trottinetteId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Trottinette'
        },
        model: String,
        status: String,
        pricePerHour: Number,
        location: {
            lat: Number,
            lng: Number,
            address: String
        },
        batteryLevel: Number,
        thumbnailUrl: String
    },
    
    // Shared location
    sharedLocation: {
        lat: Number,
        lng: Number,
        address: String,
        placeName: String
    },
    
    // Reply to another message
    replyTo: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Message',
        default: null
    },
    
    // Forwarded message
    forwardedFrom: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Message',
        default: null
    },
    
    // Message status
    status: {
        type: String,
        enum: ['sending', 'sent', 'delivered', 'read', 'failed'],
        default: 'sent'
    },
    
    // Read tracking
    readAt: {
        type: Date,
        default: null
    },
    deliveredAt: {
        type: Date,
        default: null
    },
    
    // Reactions (likes, emojis)
    reactions: [{
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        emoji: {
            type: String,
            required: true
        },
        createdAt: {
            type: Date,
            default: Date.now
        }
    }],
    
    // Edit tracking
    isEdited: {
        type: Boolean,
        default: false
    },
    editedAt: {
        type: Date,
        default: null
    },
    editHistory: [{
        content: String,
        editedAt: Date
    }],
    
    // Delete tracking
    deletedFor: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }],
    deletedForAll: {
        type: Boolean,
        default: false
    },
    deletedAt: {
        type: Date,
        default: null
    },
    
    // AI generated (for support)
    isAiGenerated: {
        type: Boolean,
        default: false
    },
    
    // Pinned in thread
    isPinned: {
        type: Boolean,
        default: false
    },
    pinnedAt: {
        type: Date,
        default: null
    },
    pinnedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    
    // Metadata
    metadata: {
        type: mongoose.Schema.Types.Mixed,
        default: {}
    }
}, {
    timestamps: true
});

// ==================== INDEXES ====================
messageSchema.index({ thread: 1, createdAt: -1 });
messageSchema.index({ sender: 1, receiver: 1, createdAt: -1 });
messageSchema.index({ thread: 1, isPinned: 1 });
messageSchema.index({ 'reactions.user': 1 });

// ==================== VIRTUALS ====================
messageSchema.virtual('reactionCounts').get(function() {
    const counts = {};
    this.reactions.forEach(r => {
        counts[r.emoji] = (counts[r.emoji] || 0) + 1;
    });
    return counts;
});

// ==================== METHODS ====================

// Add reaction
messageSchema.methods.addReaction = async function(userId, emoji) {
    const existingIndex = this.reactions.findIndex(
        r => r.user.toString() === userId.toString() && r.emoji === emoji
    );
    
    if (existingIndex > -1) {
        // Remove if same reaction
        this.reactions.splice(existingIndex, 1);
    } else {
        // Remove other reactions from same user and add new one
        this.reactions = this.reactions.filter(
            r => r.user.toString() !== userId.toString()
        );
        this.reactions.push({ user: userId, emoji });
    }
    
    return await this.save();
};

// Edit message
messageSchema.methods.edit = async function(newContent) {
    // Save old content to history
    this.editHistory.push({
        content: this.content,
        editedAt: new Date()
    });
    
    this.content = newContent;
    this.isEdited = true;
    this.editedAt = new Date();
    
    return await this.save();
};

// Soft delete for user
messageSchema.methods.deleteFor = async function(userId) {
    if (!this.deletedFor.includes(userId)) {
        this.deletedFor.push(userId);
    }
    return await this.save();
};

// Delete for all
messageSchema.methods.deleteForAll = async function() {
    this.deletedForAll = true;
    this.deletedAt = new Date();
    this.content = 'Ce message a été supprimé';
    this.attachments = [];
    return await this.save();
};

// Mark as read
messageSchema.methods.markAsRead = async function() {
    if (!this.readAt) {
        this.readAt = new Date();
        this.status = 'read';
        return await this.save();
    }
    return this;
};

// Pin message
messageSchema.methods.pin = async function(userId) {
    this.isPinned = true;
    this.pinnedAt = new Date();
    this.pinnedBy = userId;
    return await this.save();
};

// Unpin message
messageSchema.methods.unpin = async function() {
    this.isPinned = false;
    this.pinnedAt = null;
    this.pinnedBy = null;
    return await this.save();
};

// ==================== STATICS ====================

// Get messages for thread (excluding deleted)
messageSchema.statics.getThreadMessages = async function(threadId, userId, options = {}) {
    const { page = 1, limit = 50, before, after } = options;
    
    const query = {
        thread: threadId,
        deletedFor: { $ne: userId },
        deletedForAll: { $ne: true }
    };
    
    if (before) {
        query.createdAt = { $lt: new Date(before) };
    }
    if (after) {
        query.createdAt = { ...query.createdAt, $gt: new Date(after) };
    }
    
    return await this.find(query)
        .populate('sender', 'username avatar')
        .populate('receiver', 'username avatar')
        .populate('replyTo', 'content sender')
        .populate('sharedTrottinette.trottinetteId', 'model status')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit);
};

// Get pinned messages
messageSchema.statics.getPinnedMessages = async function(threadId) {
    return await this.find({
        thread: threadId,
        isPinned: true,
        deletedForAll: { $ne: true }
    })
    .populate('sender', 'username avatar')
    .populate('pinnedBy', 'username')
    .sort({ pinnedAt: -1 });
};

// Search messages
messageSchema.statics.searchMessages = async function(userId, query, options = {}) {
    const { threadId, limit = 20 } = options;
    
    const searchQuery = {
        $or: [{ sender: userId }, { receiver: userId }],
        content: { $regex: query, $options: 'i' },
        deletedFor: { $ne: userId },
        deletedForAll: { $ne: true }
    };
    
    if (threadId) {
        searchQuery.thread = threadId;
    }
    
    return await this.find(searchQuery)
        .populate('sender', 'username avatar')
        .populate('thread', 'participants')
        .sort({ createdAt: -1 })
        .limit(limit);
};

// Get unread count
messageSchema.statics.getUnreadCount = async function(userId, threadId = null) {
    const query = {
        receiver: userId,
        readAt: null,
        deletedFor: { $ne: userId },
        deletedForAll: { $ne: true }
    };
    
    if (threadId) {
        query.thread = threadId;
    }
    
    return await this.countDocuments(query);
};

module.exports = mongoose.model('Message', messageSchema);
