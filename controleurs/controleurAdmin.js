const User = require('../models/user');
const Message = require('../models/message');
const Thread = require('../models/thread');
const Avis = require('../models/avis');
const Location = require('../models/location');
const Trottinette = require('../models/trottinette');
const SupportTicket = require('../models/supportTicket');
const Notification = require('../models/notification');
const ActivityLog = require('../models/activityLog');
const Session = require('../models/session');
const Promotion = require('../models/promotion');
const Friendship = require('../models/friendship');
const EmailService = require('../services/emailService');
const { hacherMotDePasse } = require('../utils/securite');

// ==================== DASHBOARD & ANALYTICS ====================

// Get comprehensive dashboard stats
exports.getDashboardStats = async (req, res) => {
    try {
        const now = new Date();
        const today = new Date(now.setHours(0, 0, 0, 0));
        const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        
        // User stats
        const [
            totalUsers,
            activeUsers,
            newUsersToday,
            newUsersThisMonth,
            verifiedUsers,
            suspendedUsers
        ] = await Promise.all([
            User.countDocuments(),
            User.countDocuments({ status: 'ACTIVE' }),
            User.countDocuments({ createdAt: { $gte: today } }),
            User.countDocuments({ createdAt: { $gte: thisMonth } }),
            User.countDocuments({ isEmailVerified: true }),
            User.countDocuments({ status: 'SUSPENDED' })
        ]);
        
        // Rental stats
        const [
            totalRentals,
            activeRentals,
            rentalsToday,
            rentalRevenue
        ] = await Promise.all([
            Location.countDocuments(),
            Location.countDocuments({ status: 'ONGOING' }),
            Location.countDocuments({ startTime: { $gte: today } }),
            Location.aggregate([
                { $match: { status: 'FINISHED', totalPrice: { $exists: true } } },
                { $group: { _id: null, total: { $sum: '$totalPrice' } } }
            ])
        ]);
        
        // Scooter stats
        const [
            totalScooters,
            availableScooters,
            rentedScooters,
            maintenanceScooters
        ] = await Promise.all([
            Trottinette.countDocuments(),
            Trottinette.countDocuments({ status: 'AVAILABLE' }),
            Trottinette.countDocuments({ status: 'RENTED' }),
            Trottinette.countDocuments({ status: 'MAINTENANCE' })
        ]);
        
        // Review stats
        const [
            totalReviews,
            avgRating,
            reportedReviews
        ] = await Promise.all([
            Avis.countDocuments(),
            Avis.aggregate([
                { $match: { statut: 'PUBLISHED' } },
                { $group: { _id: null, avg: { $avg: '$note' } } }
            ]),
            Avis.countDocuments({ statut: 'REPORTED' })
        ]);
        
        // Message stats
        const [
            totalMessages,
            messagesToday
        ] = await Promise.all([
            Message.countDocuments(),
            Message.countDocuments({ createdAt: { $gte: today } })
        ]);
        
        // Support stats
        const [
            openTickets,
            urgentTickets
        ] = await Promise.all([
            SupportTicket.countDocuments({ status: { $in: ['open', 'in_progress'] } }),
            SupportTicket.countDocuments({ priority: 'urgent', status: { $nin: ['resolved', 'closed'] } })
        ]);
        
        res.status(200).json({
            users: {
                total: totalUsers,
                active: activeUsers,
                newToday: newUsersToday,
                newThisMonth: newUsersThisMonth,
                verified: verifiedUsers,
                suspended: suspendedUsers
            },
            rentals: {
                total: totalRentals,
                active: activeRentals,
                today: rentalsToday,
                revenue: rentalRevenue[0]?.total || 0
            },
            scooters: {
                total: totalScooters,
                available: availableScooters,
                rented: rentedScooters,
                maintenance: maintenanceScooters
            },
            reviews: {
                total: totalReviews,
                avgRating: avgRating[0]?.avg?.toFixed(1) || 0,
                reported: reportedReviews
            },
            messages: {
                total: totalMessages,
                today: messagesToday
            },
            support: {
                openTickets,
                urgentTickets
            },
            timestamp: new Date()
        });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur', details: [error.message] });
    }
};

// Get analytics data
exports.getAnalytics = async (req, res) => {
    try {
        const { period = '30d' } = req.query;
        const days = parseInt(period) || 30;
        const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
        
        // Daily registrations
        const registrations = await User.aggregate([
            { $match: { createdAt: { $gte: startDate } } },
            {
                $group: {
                    _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
                    count: { $sum: 1 }
                }
            },
            { $sort: { _id: 1 } }
        ]);
        
        // Daily rentals
        const rentals = await Location.aggregate([
            { $match: { startTime: { $gte: startDate } } },
            {
                $group: {
                    _id: { $dateToString: { format: '%Y-%m-%d', date: '$startTime' } },
                    count: { $sum: 1 },
                    revenue: { $sum: '$totalPrice' }
                }
            },
            { $sort: { _id: 1 } }
        ]);
        
        // Daily messages
        const messages = await Message.aggregate([
            { $match: { createdAt: { $gte: startDate } } },
            {
                $group: {
                    _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
                    count: { $sum: 1 }
                }
            },
            { $sort: { _id: 1 } }
        ]);
        
        // Top users by rentals
        const topUsers = await Location.aggregate([
            { $match: { status: 'FINISHED' } },
            { $group: { _id: '$user', rentalCount: { $sum: 1 }, totalSpent: { $sum: '$totalPrice' } } },
            { $sort: { rentalCount: -1 } },
            { $limit: 10 },
            { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } },
            { $unwind: '$user' },
            { $project: { username: '$user.username', email: '$user.email', rentalCount: 1, totalSpent: 1 } }
        ]);
        
        res.status(200).json({
            period: `${days} days`,
            registrations,
            rentals,
            messages,
            topUsers
        });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// ==================== USER MANAGEMENT ====================

// List all users with advanced filters
exports.listUsers = async (req, res) => {
    try {
        const {
            page = 1,
            limit = 20,
            status,
            role,
            riskScore,
            search,
            sortBy = 'createdAt',
            sortOrder = 'desc',
            isEmailVerified,
            startDate,
            endDate
        } = req.query;
        
        const query = {};
        
        if (status) query.status = status;
        if (role) query.role = role;
        if (riskScore) query.riskScore = riskScore;
        if (isEmailVerified !== undefined) query.isEmailVerified = isEmailVerified === 'true';
        
        if (search) {
            query.$or = [
                { email: { $regex: search, $options: 'i' } },
                { username: { $regex: search, $options: 'i' } },
                { firstName: { $regex: search, $options: 'i' } },
                { lastName: { $regex: search, $options: 'i' } }
            ];
        }
        
        if (startDate || endDate) {
            query.createdAt = {};
            if (startDate) query.createdAt.$gte = new Date(startDate);
            if (endDate) query.createdAt.$lte = new Date(endDate);
        }
        
        const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };
        
        const [users, total] = await Promise.all([
            User.find(query)
                .select('-passwordHash -verificationToken -resetPasswordToken')
                .sort(sort)
                .skip((page - 1) * limit)
                .limit(parseInt(limit)),
            User.countDocuments(query)
        ]);
        
        res.status(200).json({
            users,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total,
                pages: Math.ceil(total / limit)
            }
        });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Get detailed user info
exports.getUserDetails = async (req, res) => {
    try {
        const { id } = req.params;
        
        const [user, rentals, reviews, messages, sessions, activity] = await Promise.all([
            User.findById(id).select('-passwordHash'),
            Location.find({ user: id }).sort({ startTime: -1 }).limit(10),
            Avis.find({ $or: [{ auteur: id }, { cible: id }] }).sort({ createdAt: -1 }).limit(10),
            Message.countDocuments({ $or: [{ sender: id }, { receiver: id }] }),
            Session.find({ user: id, isActive: true }),
            ActivityLog.find({ user: id }).sort({ createdAt: -1 }).limit(20)
        ]);
        
        if (!user) {
            return res.status(404).json({ statusCode: 404, message: 'Utilisateur non trouvé' });
        }
        
        res.status(200).json({
            user,
            stats: {
                totalRentals: rentals.length,
                totalMessages: messages,
                activeSessions: sessions.length
            },
            recentRentals: rentals,
            recentReviews: reviews,
            activeSessions: sessions,
            recentActivity: activity
        });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Update user (admin full control)
exports.updateUser = async (req, res) => {
    try {
        const { id } = req.params;
        const adminId = req.utilisateur.id;
        const updates = req.body;
        
        // Fields that admin can update
        const allowedFields = [
            'status', 'role', 'riskScore', 'walletBalance', 
            'isEmailVerified', 'firstName', 'lastName',
            'email', 'username'
        ];
        
        const updateData = {};
        allowedFields.forEach(field => {
            if (updates[field] !== undefined) {
                updateData[field] = updates[field];
            }
        });
        
        const user = await User.findByIdAndUpdate(id, updateData, { new: true })
            .select('-passwordHash');
        
        if (!user) {
            return res.status(404).json({ statusCode: 404, message: 'Utilisateur non trouvé' });
        }
        
        // Log admin action
        await ActivityLog.log(id, 'admin_action', {
            description: `Profil mis à jour par admin`,
            performedBy: adminId,
            metadata: { changes: updateData }
        });
        
        res.status(200).json({ message: 'Utilisateur mis à jour', user });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Suspend user
exports.suspendUser = async (req, res) => {
    try {
        const { id } = req.params;
        const { reason, duration } = req.body;
        const adminId = req.utilisateur.id;
        
        const user = await User.findByIdAndUpdate(
            id,
            { status: 'SUSPENDED' },
            { new: true }
        );
        
        if (!user) {
            return res.status(404).json({ statusCode: 404, message: 'Utilisateur non trouvé' });
        }
        
        // Revoke all sessions
        await Session.revokeAllUserSessions(id, null, 'admin_revoke');
        
        // Send email notification
        await EmailService.sendAccountSuspended(user.email, user.username, reason);
        
        // Log action
        await ActivityLog.log(id, 'account_suspended', {
            description: `Compte suspendu: ${reason}`,
            performedBy: adminId,
            metadata: { reason, duration }
        });
        
        res.status(200).json({ message: 'Utilisateur suspendu', user });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Unsuspend user
exports.unsuspendUser = async (req, res) => {
    try {
        const { id } = req.params;
        const adminId = req.utilisateur.id;
        
        const user = await User.findByIdAndUpdate(
            id,
            { status: 'ACTIVE' },
            { new: true }
        );
        
        if (!user) {
            return res.status(404).json({ statusCode: 404, message: 'Utilisateur non trouvé' });
        }
        
        // Log action
        await ActivityLog.log(id, 'account_unlocked', {
            description: 'Compte réactivé par admin',
            performedBy: adminId
        });
        
        res.status(200).json({ message: 'Utilisateur réactivé', user });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Delete user (soft delete)
exports.deleteUser = async (req, res) => {
    try {
        const { id } = req.params;
        const { hardDelete = false } = req.body;
        const adminId = req.utilisateur.id;
        
        if (hardDelete) {
            // Hard delete - remove all data
            await Promise.all([
                User.findByIdAndDelete(id),
                Message.deleteMany({ $or: [{ sender: id }, { receiver: id }] }),
                Avis.deleteMany({ $or: [{ auteur: id }, { cible: id }] }),
                Location.deleteMany({ user: id }),
                Session.deleteMany({ user: id }),
                ActivityLog.deleteMany({ user: id }),
                Notification.deleteMany({ recipient: id })
            ]);
            
            return res.status(200).json({ message: 'Utilisateur supprimé définitivement' });
        }
        
        // Soft delete
        const user = await User.findByIdAndUpdate(id, {
            status: 'DELETED',
            email: `deleted_${id}@anonymous.com`,
            username: `deleted_${id}`,
            firstName: 'Utilisateur',
            lastName: 'Supprimé'
        });
        
        if (!user) {
            return res.status(404).json({ statusCode: 404, message: 'Utilisateur non trouvé' });
        }
        
        // Revoke all sessions
        await Session.revokeAllUserSessions(id, null, 'admin_revoke');
        
        // Log action
        await ActivityLog.log(id, 'account_deleted', {
            description: 'Compte supprimé par admin',
            performedBy: adminId
        });
        
        res.status(200).json({ message: 'Utilisateur supprimé (soft delete)' });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Reset user password
exports.resetUserPassword = async (req, res) => {
    try {
        const { id } = req.params;
        const { newPassword, notifyUser = true } = req.body;
        const adminId = req.utilisateur.id;
        
        if (!newPassword || newPassword.length < 8) {
            return res.status(400).json({ 
                statusCode: 400, 
                message: 'Le mot de passe doit contenir au moins 8 caractères' 
            });
        }
        
        const passwordHash = await hacherMotDePasse(newPassword);
        const user = await User.findByIdAndUpdate(id, { passwordHash });
        
        if (!user) {
            return res.status(404).json({ statusCode: 404, message: 'Utilisateur non trouvé' });
        }
        
        // Revoke all sessions
        await Session.revokeAllUserSessions(id, null, 'password_changed');
        
        // Notify user if requested
        if (notifyUser) {
            await EmailService.sendPasswordChangedEmail(user.email, user.username);
        }
        
        // Log action
        await ActivityLog.log(id, 'password_change', {
            description: 'Mot de passe réinitialisé par admin',
            performedBy: adminId
        });
        
        res.status(200).json({ message: 'Mot de passe réinitialisé' });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Impersonate user (login as user)
exports.impersonateUser = async (req, res) => {
    try {
        const { id } = req.params;
        const adminId = req.utilisateur.id;
        const { genererToken } = require('../utils/securite');
        
        const user = await User.findById(id);
        if (!user) {
            return res.status(404).json({ statusCode: 404, message: 'Utilisateur non trouvé' });
        }
        
        // Generate token for user with impersonation flag
        const token = genererToken({
            ...user.toObject(),
            impersonatedBy: adminId
        });
        
        // Log action
        await ActivityLog.log(adminId, 'admin_action', {
            description: `Admin a impersoné l'utilisateur ${user.username}`,
            metadata: { targetUserId: id }
        });
        
        res.status(200).json({
            message: 'Session d\'impersonation créée',
            token,
            user: {
                id: user._id,
                username: user.username,
                email: user.email,
                role: user.role
            }
        });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// ==================== MESSAGE MODERATION ====================

// Get all messages (with filters)
exports.getAllMessages = async (req, res) => {
    try {
        const { page = 1, limit = 50, userId, search, startDate, endDate } = req.query;
        
        const query = {};
        if (userId) {
            query.$or = [{ sender: userId }, { receiver: userId }];
        }
        if (search) {
            query.content = { $regex: search, $options: 'i' };
        }
        if (startDate || endDate) {
            query.createdAt = {};
            if (startDate) query.createdAt.$gte = new Date(startDate);
            if (endDate) query.createdAt.$lte = new Date(endDate);
        }
        
        const [messages, total] = await Promise.all([
            Message.find(query)
                .populate('sender', 'username email')
                .populate('receiver', 'username email')
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(parseInt(limit)),
            Message.countDocuments(query)
        ]);
        
        res.status(200).json({
            messages,
            pagination: { page: parseInt(page), limit: parseInt(limit), total }
        });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Delete message (admin)
exports.deleteMessage = async (req, res) => {
    try {
        const { id } = req.params;
        const adminId = req.utilisateur.id;
        
        const message = await Message.findByIdAndUpdate(id, {
            deletedForAll: true,
            deletedAt: new Date(),
            content: '[Message supprimé par l\'administrateur]'
        });
        
        if (!message) {
            return res.status(404).json({ statusCode: 404, message: 'Message non trouvé' });
        }
        
        // Log action
        await ActivityLog.log(adminId, 'admin_action', {
            description: 'Message supprimé par admin',
            relatedEntity: { entityType: 'Message', entityId: id }
        });
        
        res.status(200).json({ message: 'Message supprimé' });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// ==================== REVIEW MODERATION ====================

// Get all reviews
exports.getAllReviews = async (req, res) => {
    try {
        const { page = 1, limit = 20, status, minRating, maxRating } = req.query;
        
        const query = {};
        if (status) query.statut = status;
        if (minRating) query.note = { $gte: parseInt(minRating) };
        if (maxRating) query.note = { ...query.note, $lte: parseInt(maxRating) };
        
        const [reviews, total] = await Promise.all([
            Avis.find(query)
                .populate('auteur', 'username email')
                .populate('cible', 'username email')
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(parseInt(limit)),
            Avis.countDocuments(query)
        ]);
        
        res.status(200).json({
            reviews,
            pagination: { page: parseInt(page), limit: parseInt(limit), total }
        });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Moderate review
exports.moderateReview = async (req, res) => {
    try {
        const { id } = req.params;
        const { action, reason } = req.body;
        const adminId = req.utilisateur.id;
        
        if (!['PUBLISHED', 'HIDDEN', 'DELETED'].includes(action)) {
            return res.status(400).json({ statusCode: 400, message: 'Action invalide' });
        }
        
        const review = await Avis.findByIdAndUpdate(id, { statut: action }, { new: true });
        
        if (!review) {
            return res.status(404).json({ statusCode: 404, message: 'Avis non trouvé' });
        }
        
        // Log action
        await ActivityLog.log(adminId, 'admin_action', {
            description: `Avis modéré: ${action}`,
            relatedEntity: { entityType: 'Avis', entityId: id },
            metadata: { reason }
        });
        
        res.status(200).json({ message: 'Avis modéré', review });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// ==================== SYSTEM SETTINGS ====================

// Get system settings
exports.getSystemSettings = async (req, res) => {
    try {
        // In a real app, these would come from a Settings collection
        const settings = {
            maintenance: {
                enabled: process.env.MAINTENANCE_MODE === 'true',
                message: process.env.MAINTENANCE_MESSAGE || 'Maintenance en cours'
            },
            registration: {
                enabled: process.env.REGISTRATION_ENABLED !== 'false',
                requireEmailVerification: true
            },
            rental: {
                minDuration: 5, // minutes
                maxDuration: 480, // 8 hours
                pricePerMinute: 0.15
            },
            limits: {
                maxFileSize: 10 * 1024 * 1024,
                maxFilesPerMessage: 5,
                maxMessageLength: 5000
            }
        };
        
        res.status(200).json(settings);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Send broadcast notification
exports.sendBroadcast = async (req, res) => {
    try {
        const { title, body, targetUsers, type = 'system_alert' } = req.body;
        const adminId = req.utilisateur.id;
        
        let users;
        if (targetUsers && targetUsers.length > 0) {
            users = await User.find({ _id: { $in: targetUsers } });
        } else {
            users = await User.find({ status: 'ACTIVE' });
        }
        
        // Create notifications for all users
        const notifications = users.map(user => ({
            recipient: user._id,
            type,
            title,
            body,
            priority: 'high'
        }));
        
        await Notification.insertMany(notifications);
        
        // Emit via Socket.io if available
        if (global.io) {
            users.forEach(user => {
                global.io.to(user._id.toString()).emit('broadcast', { title, body });
            });
        }
        
        // Log action
        await ActivityLog.log(adminId, 'admin_action', {
            description: `Broadcast envoyé à ${users.length} utilisateurs`,
            metadata: { title, targetCount: users.length }
        });
        
        res.status(200).json({ 
            message: 'Broadcast envoyé',
            recipientCount: users.length
        });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

module.exports = exports;
