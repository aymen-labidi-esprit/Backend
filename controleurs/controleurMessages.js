const Message = require('../models/message');
const Thread = require('../models/thread');
const User = require('../models/user');

// Send a message (auto-creates thread if needed)
exports.sendMessage = async (req, res) => {
    try {
        const { receiverId, content } = req.body;
        const senderId = req.utilisateur.id;

        if (!receiverId || !content) {
            return res.status(400).json({ statusCode: 400, message: 'Destinataire et contenu requis' });
        }

        // Find or create thread
        let thread = await Thread.findOne({
            participants: { $all: [senderId, receiverId] }
        });

        if (!thread) {
            thread = new Thread({
                participants: [senderId, receiverId]
            });
            await thread.save();
        }

        const message = new Message({
            sender: senderId,
            receiver: receiverId,
            content,
            thread: thread._id
        });

        await message.save();

        // Update thread last message
        thread.lastMessage = message._id;
        thread.updatedAt = Date.now();
        await thread.save();

        // Socket.io
        const io = req.app.get('io');
        // Emit to receiver's room (using their user ID)
        io.to(receiverId).emit('receive_message', await message.populate('sender', 'username'));

        res.status(201).json(message);
    } catch (error) {
        console.error(error);
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Get user threads (conversations)
exports.getUserThreads = async (req, res) => {
    try {
        const userId = req.utilisateur.id;
        const threads = await Thread.find({ participants: userId })
            .populate('participants', 'username email role')
            .populate('lastMessage')
            .sort({ updatedAt: -1 });

        // Format for frontend
        const formattedThreads = threads.map(t => {
            const otherParticipant = t.participants.find(p => p._id.toString() !== userId);
            return {
                id: t._id,
                userId: otherParticipant?._id,
                userName: otherParticipant?.username,
                lastMessage: t.lastMessage,
                updatedAt: t.updatedAt
            };
        });

        res.status(200).json(formattedThreads);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Get messages for a specific thread
exports.getThreadMessages = async (req, res) => {
    try {
        const { threadId } = req.params;
        const userId = req.utilisateur.id;

        // Verify participation
        const thread = await Thread.findOne({ _id: threadId, participants: userId });
        if (!thread) {
            return res.status(403).json({ statusCode: 403, message: 'Accès refusé' });
        }

        const messages = await Message.find({ thread: threadId })
            .populate('sender', 'username')
            .sort({ createdAt: 1 });

        res.status(200).json(messages);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

exports.markAsRead = async (req, res) => {
    try {
        const { threadId } = req.body;
        const userId = req.utilisateur.id;

        await Message.updateMany(
            { thread: threadId, receiver: userId, readAt: null },
            { readAt: new Date() }
        );

        res.status(200).json({ message: 'Messages lus' });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Admin: Get all chat sessions (threads)
exports.getAdminChatSessions = async (req, res) => {
    try {
        const threads = await Thread.find()
            .populate('participants', 'username email')
            .populate('lastMessage')
            .sort({ updatedAt: -1 });

        res.status(200).json(threads);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Admin: Get messages for a user (via thread lookup)
exports.getAdminUserChat = async (req, res) => {
    try {
        const { userId } = req.params;

        // Find threads involving this user
        const threads = await Thread.find({ participants: userId })
            .populate('participants', 'username email role')
            .populate('lastMessage')
            .sort({ updatedAt: -1 });

        res.status(200).json(threads);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

exports.adminSendMessage = async (req, res) => {
    try {
        const { userId } = req.params;
        const { text, isAiGenerated } = req.body;
        const adminId = req.utilisateur.id;

        // Find or create thread
        let thread = await Thread.findOne({
            participants: { $all: [adminId, userId] }
        });

        if (!thread) {
            thread = new Thread({
                participants: [adminId, userId]
            });
            await thread.save();
        }

        const newMessage = new Message({
            sender: adminId,
            receiver: userId,
            content: text,
            isAiGenerated: !!isAiGenerated,
            thread: thread._id
        });

        await newMessage.save();

        // Update thread
        thread.lastMessage = newMessage._id;
        thread.updatedAt = Date.now();
        await thread.save();

        // Socket emit
        const io = req.app.get('io');
        io.to(userId).emit('receive_message', await newMessage.populate('sender', 'username'));

        res.status(200).json(newMessage);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};
