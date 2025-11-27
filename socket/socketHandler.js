const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const User = require('../models/user');
const Thread = require('../models/thread');
const Message = require('../models/message');

// Online users tracking
const onlineUsers = new Map(); // userId -> Set of socketIds
const userSockets = new Map(); // socketId -> userId
const typingUsers = new Map(); // threadId -> Map of userId -> timeout

// Initialize Socket.io
const initializeSocket = (server) => {
    const io = new Server(server, {
        cors: {
            origin: process.env.FRONTEND_URL || 'http://localhost:5173',
            methods: ['GET', 'POST'],
            credentials: true
        },
        pingTimeout: 60000,
        pingInterval: 25000
    });
    
    // Authentication middleware
    io.use(async (socket, next) => {
        try {
            const token = socket.handshake.auth.token || socket.handshake.query.token;
            
            if (!token) {
                return next(new Error('Authentication required'));
            }
            
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            const user = await User.findById(decoded.id).select('username avatar status');
            
            if (!user || user.status === 'DELETED' || user.status === 'SUSPENDED') {
                return next(new Error('User not found or inactive'));
            }
            
            socket.user = {
                id: decoded.id,
                username: user.username,
                avatar: user.avatar?.url
            };
            
            next();
        } catch (error) {
            next(new Error('Invalid token'));
        }
    });
    
    io.on('connection', (socket) => {
        const userId = socket.user.id;
        console.log(`👤 User connected: ${socket.user.username} (${socket.id})`);
        
        // Track online status
        if (!onlineUsers.has(userId)) {
            onlineUsers.set(userId, new Set());
        }
        onlineUsers.get(userId).add(socket.id);
        userSockets.set(socket.id, userId);
        
        // Join user's personal room
        socket.join(userId);
        
        // Broadcast online status to friends
        broadcastPresence(io, userId, 'online');
        
        // ==================== PRESENCE ====================
        
        socket.on('get_online_users', (userIds, callback) => {
            const online = userIds.filter(id => onlineUsers.has(id) && onlineUsers.get(id).size > 0);
            callback(online);
        });
        
        // ==================== MESSAGING ====================
        
        // Join thread room
        socket.on('join_thread', async (threadId) => {
            try {
                const thread = await Thread.findOne({
                    _id: threadId,
                    participants: userId
                });
                
                if (thread) {
                    socket.join(`thread:${threadId}`);
                    console.log(`📨 ${socket.user.username} joined thread ${threadId}`);
                }
            } catch (error) {
                console.error('Join thread error:', error);
            }
        });
        
        // Leave thread room
        socket.on('leave_thread', (threadId) => {
            socket.leave(`thread:${threadId}`);
        });
        
        // Send message (real-time)
        socket.on('send_message', async (data, callback) => {
            try {
                const { threadId, receiverId, content, messageType = 'text', attachments = [] } = data;
                
                // Create message
                const message = new Message({
                    sender: userId,
                    receiver: receiverId,
                    thread: threadId,
                    content,
                    messageType,
                    attachments,
                    status: 'sent'
                });
                
                await message.save();
                
                // Update thread
                const thread = await Thread.findById(threadId);
                if (thread) {
                    await thread.addMessage(message._id, attachments.length > 0);
                    await thread.incrementUnread(receiverId);
                }
                
                // Populate message
                const populatedMessage = await Message.findById(message._id)
                    .populate('sender', 'username avatar');
                
                // Emit to thread room
                io.to(`thread:${threadId}`).emit('new_message', populatedMessage);
                
                // Emit to receiver's personal room (for notifications)
                io.to(receiverId).emit('message_notification', {
                    threadId,
                    message: populatedMessage
                });
                
                // Update message status to delivered if receiver is online
                if (onlineUsers.has(receiverId)) {
                    message.status = 'delivered';
                    message.deliveredAt = new Date();
                    await message.save();
                    
                    io.to(`thread:${threadId}`).emit('message_delivered', {
                        messageId: message._id
                    });
                }
                
                callback({ success: true, message: populatedMessage });
            } catch (error) {
                console.error('Send message error:', error);
                callback({ success: false, error: error.message });
            }
        });
        
        // ==================== TYPING INDICATORS ====================
        
        socket.on('typing_start', ({ threadId }) => {
            socket.to(`thread:${threadId}`).emit('user_typing', {
                threadId,
                userId,
                username: socket.user.username
            });
            
            // Set timeout to auto-stop typing
            if (!typingUsers.has(threadId)) {
                typingUsers.set(threadId, new Map());
            }
            
            // Clear existing timeout
            const threadTyping = typingUsers.get(threadId);
            if (threadTyping.has(userId)) {
                clearTimeout(threadTyping.get(userId));
            }
            
            // Set new timeout (5 seconds)
            const timeout = setTimeout(() => {
                socket.to(`thread:${threadId}`).emit('user_stopped_typing', {
                    threadId,
                    userId
                });
                threadTyping.delete(userId);
            }, 5000);
            
            threadTyping.set(userId, timeout);
        });
        
        socket.on('typing_stop', ({ threadId }) => {
            socket.to(`thread:${threadId}`).emit('user_stopped_typing', {
                threadId,
                userId
            });
            
            // Clear timeout
            if (typingUsers.has(threadId)) {
                const threadTyping = typingUsers.get(threadId);
                if (threadTyping.has(userId)) {
                    clearTimeout(threadTyping.get(userId));
                    threadTyping.delete(userId);
                }
            }
        });
        
        // ==================== READ RECEIPTS ====================
        
        socket.on('mark_read', async ({ threadId, messageIds }) => {
            try {
                await Message.updateMany(
                    { _id: { $in: messageIds }, receiver: userId },
                    { readAt: new Date(), status: 'read' }
                );
                
                // Get the thread to find the other participant
                const thread = await Thread.findById(threadId);
                if (thread) {
                    await thread.resetUnread(userId);
                    
                    // Notify sender
                    const otherParticipant = thread.participants.find(
                        p => p.toString() !== userId
                    );
                    
                    if (otherParticipant) {
                        io.to(otherParticipant.toString()).emit('messages_read', {
                            threadId,
                            messageIds,
                            readBy: userId,
                            readAt: new Date()
                        });
                    }
                }
            } catch (error) {
                console.error('Mark read error:', error);
            }
        });
        
        // ==================== REACTIONS ====================
        
        socket.on('add_reaction', async ({ messageId, emoji }, callback) => {
            try {
                const message = await Message.findById(messageId);
                if (!message) {
                    return callback({ success: false, error: 'Message not found' });
                }
                
                await message.addReaction(userId, emoji);
                
                // Emit to thread
                io.to(`thread:${message.thread}`).emit('message_reaction', {
                    messageId,
                    reactions: message.reactions,
                    addedBy: userId,
                    emoji
                });
                
                callback({ success: true });
            } catch (error) {
                callback({ success: false, error: error.message });
            }
        });
        
        // ==================== MESSAGE ACTIONS ====================
        
        socket.on('edit_message', async ({ messageId, content }, callback) => {
            try {
                const message = await Message.findOne({
                    _id: messageId,
                    sender: userId
                });
                
                if (!message) {
                    return callback({ success: false, error: 'Message not found' });
                }
                
                await message.edit(content);
                
                io.to(`thread:${message.thread}`).emit('message_edited', {
                    messageId,
                    content,
                    editedAt: message.editedAt
                });
                
                callback({ success: true });
            } catch (error) {
                callback({ success: false, error: error.message });
            }
        });
        
        socket.on('delete_message', async ({ messageId, forAll }, callback) => {
            try {
                const message = await Message.findById(messageId);
                
                if (!message) {
                    return callback({ success: false, error: 'Message not found' });
                }
                
                if (forAll && message.sender.toString() === userId) {
                    await message.deleteForAll();
                    
                    io.to(`thread:${message.thread}`).emit('message_deleted', {
                        messageId,
                        deletedForAll: true
                    });
                } else {
                    await message.deleteFor(userId);
                }
                
                callback({ success: true });
            } catch (error) {
                callback({ success: false, error: error.message });
            }
        });
        
        // ==================== VIDEO/AUDIO CALLS (Signaling) ====================
        
        socket.on('call_user', ({ userToCall, signalData, callType }) => {
            io.to(userToCall).emit('incoming_call', {
                signal: signalData,
                from: userId,
                fromUsername: socket.user.username,
                fromAvatar: socket.user.avatar,
                callType
            });
        });
        
        socket.on('answer_call', ({ to, signal }) => {
            io.to(to).emit('call_accepted', { signal });
        });
        
        socket.on('reject_call', ({ to }) => {
            io.to(to).emit('call_rejected');
        });
        
        socket.on('end_call', ({ to }) => {
            io.to(to).emit('call_ended');
        });
        
        socket.on('ice_candidate', ({ to, candidate }) => {
            io.to(to).emit('ice_candidate', { candidate });
        });
        
        // ==================== NOTIFICATIONS ====================
        
        socket.on('subscribe_notifications', () => {
            socket.join(`notifications:${userId}`);
        });
        
        // ==================== DISCONNECT ====================
        
        socket.on('disconnect', () => {
            console.log(`👤 User disconnected: ${socket.user.username}`);
            
            // Remove from online tracking
            const userSocketSet = onlineUsers.get(userId);
            if (userSocketSet) {
                userSocketSet.delete(socket.id);
                
                if (userSocketSet.size === 0) {
                    onlineUsers.delete(userId);
                    // Broadcast offline status
                    broadcastPresence(io, userId, 'offline');
                    
                    // Update last seen
                    User.findByIdAndUpdate(userId, {
                        'telemetry.lastSeen': new Date()
                    }).catch(() => {});
                }
            }
            
            userSockets.delete(socket.id);
            
            // Clear typing timeouts
            typingUsers.forEach((threadTyping, threadId) => {
                if (threadTyping.has(userId)) {
                    clearTimeout(threadTyping.get(userId));
                    threadTyping.delete(userId);
                    io.to(`thread:${threadId}`).emit('user_stopped_typing', {
                        threadId,
                        userId
                    });
                }
            });
        });
    });
    
    return io;
};

// Helper: Broadcast presence to friends
const broadcastPresence = async (io, userId, status) => {
    try {
        // Get user's friends
        const Friendship = require('../models/friendship');
        const friends = await Friendship.find({
            $or: [{ requester: userId }, { recipient: userId }],
            status: 'accepted'
        });
        
        const friendIds = friends.map(f => 
            f.requester.toString() === userId ? f.recipient.toString() : f.requester.toString()
        );
        
        // Emit to each online friend
        friendIds.forEach(friendId => {
            if (onlineUsers.has(friendId)) {
                io.to(friendId).emit('user_presence', {
                    userId,
                    status,
                    lastSeen: status === 'offline' ? new Date() : null
                });
            }
        });
    } catch (error) {
        console.error('Broadcast presence error:', error);
    }
};

// Helper: Get online status
const isUserOnline = (userId) => {
    return onlineUsers.has(userId) && onlineUsers.get(userId).size > 0;
};

// Helper: Send notification to user
const sendNotificationToUser = (io, userId, notification) => {
    io.to(userId).emit('notification', notification);
};

module.exports = {
    initializeSocket,
    isUserOnline,
    sendNotificationToUser,
    onlineUsers
};
