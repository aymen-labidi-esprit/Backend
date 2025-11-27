const Message = require('../models/message');
const Thread = require('../models/thread');
const User = require('../models/user');
const Trottinette = require('../models/trottinette');
const Friendship = require('../models/friendship');
const { UploadService, uploaders } = require('../services/uploadService');
const { createNotification } = require('./notificationController');

// ==================== SEND MESSAGE ====================

// Send text message
exports.sendMessage = async (req, res) => {
    try {
        const { receiverId, content, replyTo } = req.body;
        const senderId = req.utilisateur.id;
        
        // Check if blocked
        const isBlocked = await Friendship.isBlocked(senderId, receiverId);
        if (isBlocked) {
            return res.status(403).json({ 
                statusCode: 403, 
                message: 'Vous ne pouvez pas envoyer de message à cet utilisateur' 
            });
        }
        
        if (!content || !content.trim()) {
            return res.status(400).json({ statusCode: 400, message: 'Contenu requis' });
        }
        
        // Find or create thread
        let thread = await Thread.findOrCreatePrivate(senderId, receiverId);
        
        const message = new Message({
            sender: senderId,
            receiver: receiverId,
            content: content.trim(),
            thread: thread._id,
            replyTo,
            messageType: 'text'
        });
        
        await message.save();
        
        // Update thread
        await thread.addMessage(message._id);
        await thread.incrementUnread(receiverId);
        
        // Populate and emit
        const populatedMessage = await Message.findById(message._id)
            .populate('sender', 'username avatar')
            .populate('replyTo', 'content sender');
        
        // Socket.io emit
        const io = req.app.get('io');
        if (io) {
            io.to(receiverId).emit('receive_message', populatedMessage);
            io.to(senderId).emit('message_sent', populatedMessage);
        }
        
        // Create notification
        const sender = await User.findById(senderId);
        await createNotification(
            receiverId,
            'message_received',
            'Nouveau message',
            `${sender.username} vous a envoyé un message`,
            { actionUrl: `/messages/${thread._id}` }
        );
        
        res.status(201).json(populatedMessage);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur', details: [error.message] });
    }
};

// Send message with attachments
exports.sendMessageWithAttachments = async (req, res) => {
    try {
        const { receiverId, content } = req.body;
        const senderId = req.utilisateur.id;
        const files = req.files;
        
        // Check if blocked
        const isBlocked = await Friendship.isBlocked(senderId, receiverId);
        if (isBlocked) {
            return res.status(403).json({ statusCode: 403, message: 'Bloqué' });
        }
        
        // Find or create thread
        let thread = await Thread.findOrCreatePrivate(senderId, receiverId);
        
        // Upload attachments
        let attachments = [];
        if (files && files.length > 0) {
            for (const file of files) {
                const uploaded = await UploadService.uploadMessageAttachment(file, thread._id);
                attachments.push(uploaded);
            }
        }
        
        // Determine message type
        let messageType = 'text';
        if (attachments.length > 0) {
            const mimeType = attachments[0].mimeType;
            if (mimeType.startsWith('image/')) messageType = 'image';
            else if (mimeType.startsWith('video/')) messageType = 'video';
            else if (mimeType.startsWith('audio/')) messageType = 'audio';
            else messageType = 'file';
        }
        
        const message = new Message({
            sender: senderId,
            receiver: receiverId,
            content: content?.trim() || '',
            thread: thread._id,
            messageType,
            attachments
        });
        
        await message.save();
        await thread.addMessage(message._id, attachments.length > 0);
        await thread.incrementUnread(receiverId);
        
        const populatedMessage = await Message.findById(message._id)
            .populate('sender', 'username avatar');
        
        // Socket.io emit
        const io = req.app.get('io');
        if (io) {
            io.to(receiverId).emit('receive_message', populatedMessage);
        }
        
        res.status(201).json(populatedMessage);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur', details: [error.message] });
    }
};

// Share trottinette in conversation
exports.shareTrottinette = async (req, res) => {
    try {
        const { receiverId, trottinetteId, content } = req.body;
        const senderId = req.utilisateur.id;
        
        // Get trottinette details
        const trottinette = await Trottinette.findById(trottinetteId);
        if (!trottinette) {
            return res.status(404).json({ statusCode: 404, message: 'Trottinette non trouvée' });
        }
        
        // Find or create thread
        let thread = await Thread.findOrCreatePrivate(senderId, receiverId);
        
        const message = new Message({
            sender: senderId,
            receiver: receiverId,
            content: content || `🛴 Je te partage cette trottinette !`,
            thread: thread._id,
            messageType: 'trottinette',
            sharedTrottinette: {
                trottinetteId: trottinette._id,
                model: trottinette.model,
                status: trottinette.status,
                pricePerHour: trottinette.pricePerHour,
                location: trottinette.location,
                batteryLevel: trottinette.batteryLevel
            }
        });
        
        await message.save();
        await thread.addMessage(message._id);
        await thread.shareTrottinette(trottinetteId, senderId);
        
        const populatedMessage = await Message.findById(message._id)
            .populate('sender', 'username avatar')
            .populate('sharedTrottinette.trottinetteId');
        
        // Socket.io emit
        const io = req.app.get('io');
        if (io) {
            io.to(receiverId).emit('receive_message', populatedMessage);
        }
        
        res.status(201).json(populatedMessage);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Share location
exports.shareLocation = async (req, res) => {
    try {
        const { receiverId, lat, lng, address, placeName } = req.body;
        const senderId = req.utilisateur.id;
        
        let thread = await Thread.findOrCreatePrivate(senderId, receiverId);
        
        const message = new Message({
            sender: senderId,
            receiver: receiverId,
            content: `📍 ${placeName || address || 'Position partagée'}`,
            thread: thread._id,
            messageType: 'location',
            sharedLocation: { lat, lng, address, placeName }
        });
        
        await message.save();
        await thread.addMessage(message._id);
        
        const populatedMessage = await Message.findById(message._id)
            .populate('sender', 'username avatar');
        
        const io = req.app.get('io');
        if (io) {
            io.to(receiverId).emit('receive_message', populatedMessage);
        }
        
        res.status(201).json(populatedMessage);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// ==================== REACTIONS ====================

// Add/remove reaction
exports.reactToMessage = async (req, res) => {
    try {
        const { messageId } = req.params;
        const { emoji } = req.body;
        const userId = req.utilisateur.id;
        
        const message = await Message.findById(messageId);
        if (!message) {
            return res.status(404).json({ statusCode: 404, message: 'Message non trouvé' });
        }
        
        // Verify user is participant
        if (message.sender.toString() !== userId && message.receiver.toString() !== userId) {
            return res.status(403).json({ statusCode: 403, message: 'Non autorisé' });
        }
        
        await message.addReaction(userId, emoji);
        
        const updatedMessage = await Message.findById(messageId)
            .populate('reactions.user', 'username');
        
        // Emit to both participants
        const io = req.app.get('io');
        if (io) {
            io.to(message.sender.toString()).emit('message_reaction', {
                messageId,
                reactions: updatedMessage.reactions
            });
            io.to(message.receiver.toString()).emit('message_reaction', {
                messageId,
                reactions: updatedMessage.reactions
            });
        }
        
        res.status(200).json({ reactions: updatedMessage.reactions });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// ==================== EDIT & DELETE ====================

// Edit message
exports.editMessage = async (req, res) => {
    try {
        const { messageId } = req.params;
        const { content } = req.body;
        const userId = req.utilisateur.id;
        
        const message = await Message.findOne({
            _id: messageId,
            sender: userId
        });
        
        if (!message) {
            return res.status(404).json({ statusCode: 404, message: 'Message non trouvé' });
        }
        
        // Check edit time limit (15 minutes)
        const editTimeLimit = 15 * 60 * 1000;
        if (Date.now() - message.createdAt > editTimeLimit) {
            return res.status(400).json({ statusCode: 400, message: 'Délai d\'édition dépassé' });
        }
        
        await message.edit(content);
        
        const io = req.app.get('io');
        if (io) {
            io.to(message.receiver.toString()).emit('message_edited', {
                messageId,
                content,
                editedAt: message.editedAt
            });
        }
        
        res.status(200).json(message);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Delete message
exports.deleteMessage = async (req, res) => {
    try {
        const { messageId } = req.params;
        const { forAll = false } = req.body;
        const userId = req.utilisateur.id;
        
        const message = await Message.findById(messageId);
        if (!message) {
            return res.status(404).json({ statusCode: 404, message: 'Message non trouvé' });
        }
        
        // Verify user is participant
        if (message.sender.toString() !== userId && message.receiver.toString() !== userId) {
            return res.status(403).json({ statusCode: 403, message: 'Non autorisé' });
        }
        
        if (forAll && message.sender.toString() === userId) {
            await message.deleteForAll();
            
            const io = req.app.get('io');
            if (io) {
                io.to(message.receiver.toString()).emit('message_deleted', {
                    messageId,
                    deletedForAll: true
                });
            }
        } else {
            await message.deleteFor(userId);
        }
        
        res.status(200).json({ message: 'Message supprimé' });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// ==================== THREADS ====================

// Get user threads
exports.getUserThreads = async (req, res) => {
    try {
        const userId = req.utilisateur.id;
        const { includeArchived = false, page = 1, limit = 20 } = req.query;
        
        const threads = await Thread.getUserThreads(userId, {
            includeArchived: includeArchived === 'true',
            page: parseInt(page),
            limit: parseInt(limit)
        });
        
        // Format response
        const formatted = threads.map(thread => {
            const otherParticipant = thread.participants.find(
                p => p._id.toString() !== userId
            );
            const settings = thread.getUserSettings(userId);
            const unreadCount = thread.unreadCounts.get(userId) || 0;
            
            return {
                id: thread._id,
                type: thread.type,
                participant: otherParticipant,
                lastMessage: thread.lastMessage,
                lastActivity: thread.lastActivity,
                unreadCount,
                settings
            };
        });
        
        res.status(200).json(formatted);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Get thread messages
exports.getThreadMessages = async (req, res) => {
    try {
        const { threadId } = req.params;
        const { page = 1, limit = 50, before, after } = req.query;
        const userId = req.utilisateur.id;
        
        // Verify participation
        const thread = await Thread.findOne({ _id: threadId, participants: userId });
        if (!thread) {
            return res.status(403).json({ statusCode: 403, message: 'Accès refusé' });
        }
        
        const messages = await Message.getThreadMessages(threadId, userId, {
            page: parseInt(page),
            limit: parseInt(limit),
            before,
            after
        });
        
        // Reset unread count
        await thread.resetUnread(userId);
        
        res.status(200).json(messages.reverse()); // Return in chronological order
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Mark thread as read
exports.markAsRead = async (req, res) => {
    try {
        const { threadId } = req.params;
        const userId = req.utilisateur.id;
        
        // Update all messages in thread
        await Message.updateMany(
            { thread: threadId, receiver: userId, readAt: null },
            { readAt: new Date(), status: 'read' }
        );
        
        // Reset unread count
        const thread = await Thread.findById(threadId);
        if (thread) {
            await thread.resetUnread(userId);
        }
        
        // Emit read receipts
        const io = req.app.get('io');
        if (io && thread) {
            const otherParticipant = thread.participants.find(
                p => p.toString() !== userId
            );
            if (otherParticipant) {
                io.to(otherParticipant.toString()).emit('messages_read', {
                    threadId,
                    readBy: userId
                });
            }
        }
        
        res.status(200).json({ message: 'Messages marqués comme lus' });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// ==================== THREAD SETTINGS ====================

// Mute thread
exports.muteThread = async (req, res) => {
    try {
        const { threadId } = req.params;
        const { duration } = req.body; // Duration in milliseconds, null for indefinite
        const userId = req.utilisateur.id;
        
        const thread = await Thread.findOne({ _id: threadId, participants: userId });
        if (!thread) {
            return res.status(404).json({ statusCode: 404, message: 'Conversation non trouvée' });
        }
        
        await thread.mute(userId, duration);
        
        res.status(200).json({ message: 'Conversation mise en sourdine' });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Unmute thread
exports.unmuteThread = async (req, res) => {
    try {
        const { threadId } = req.params;
        const userId = req.utilisateur.id;
        
        const thread = await Thread.findOne({ _id: threadId, participants: userId });
        if (!thread) {
            return res.status(404).json({ statusCode: 404, message: 'Conversation non trouvée' });
        }
        
        await thread.unmute(userId);
        
        res.status(200).json({ message: 'Sourdine désactivée' });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Pin/unpin thread
exports.togglePinThread = async (req, res) => {
    try {
        const { threadId } = req.params;
        const userId = req.utilisateur.id;
        
        const thread = await Thread.findOne({ _id: threadId, participants: userId });
        if (!thread) {
            return res.status(404).json({ statusCode: 404, message: 'Conversation non trouvée' });
        }
        
        const settings = thread.getUserSettings(userId);
        
        if (settings.isPinned) {
            await thread.unpin(userId);
        } else {
            await thread.pin(userId);
        }
        
        res.status(200).json({ 
            isPinned: !settings.isPinned,
            message: settings.isPinned ? 'Conversation désépinglée' : 'Conversation épinglée'
        });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Archive/unarchive thread
exports.toggleArchiveThread = async (req, res) => {
    try {
        const { threadId } = req.params;
        const userId = req.utilisateur.id;
        
        const thread = await Thread.findOne({ _id: threadId, participants: userId });
        if (!thread) {
            return res.status(404).json({ statusCode: 404, message: 'Conversation non trouvée' });
        }
        
        const settings = thread.getUserSettings(userId);
        
        if (settings.isArchived) {
            await thread.unarchive(userId);
        } else {
            await thread.archive(userId);
        }
        
        res.status(200).json({
            isArchived: !settings.isArchived,
            message: settings.isArchived ? 'Conversation désarchivée' : 'Conversation archivée'
        });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// ==================== SEARCH ====================

// Search messages
exports.searchMessages = async (req, res) => {
    try {
        const { query, threadId } = req.query;
        const userId = req.utilisateur.id;
        
        if (!query || query.length < 2) {
            return res.status(400).json({ statusCode: 400, message: 'Recherche trop courte' });
        }
        
        const messages = await Message.searchMessages(userId, query, { threadId });
        
        res.status(200).json(messages);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// ==================== PINNED MESSAGES ====================

// Pin message
exports.pinMessage = async (req, res) => {
    try {
        const { messageId } = req.params;
        const userId = req.utilisateur.id;
        
        const message = await Message.findById(messageId);
        if (!message) {
            return res.status(404).json({ statusCode: 404, message: 'Message non trouvé' });
        }
        
        // Verify participation
        const thread = await Thread.findOne({
            _id: message.thread,
            participants: userId
        });
        
        if (!thread) {
            return res.status(403).json({ statusCode: 403, message: 'Non autorisé' });
        }
        
        await message.pin(userId);
        
        if (!thread.pinnedMessages.includes(messageId)) {
            thread.pinnedMessages.push(messageId);
            await thread.save();
        }
        
        res.status(200).json({ message: 'Message épinglé' });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Get pinned messages for thread
exports.getPinnedMessages = async (req, res) => {
    try {
        const { threadId } = req.params;
        const userId = req.utilisateur.id;
        
        // Verify participation
        const thread = await Thread.findOne({ _id: threadId, participants: userId });
        if (!thread) {
            return res.status(403).json({ statusCode: 403, message: 'Non autorisé' });
        }
        
        const pinnedMessages = await Message.getPinnedMessages(threadId);
        
        res.status(200).json(pinnedMessages);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// ==================== TYPING INDICATORS ====================

// Set typing status (called via REST, but better via Socket.io)
exports.setTyping = async (req, res) => {
    try {
        const { threadId, isTyping } = req.body;
        const userId = req.utilisateur.id;
        
        const thread = await Thread.findOne({ _id: threadId, participants: userId });
        if (!thread) {
            return res.status(403).json({ statusCode: 403, message: 'Non autorisé' });
        }
        
        // Emit typing status via Socket.io
        const io = req.app.get('io');
        if (io) {
            const otherParticipant = thread.participants.find(
                p => p.toString() !== userId
            );
            if (otherParticipant) {
                io.to(otherParticipant.toString()).emit('typing', {
                    threadId,
                    userId,
                    isTyping
                });
            }
        }
        
        res.status(200).json({ success: true });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

module.exports = exports;
