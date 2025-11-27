const SupportTicket = require('../models/supportTicket');
const { createNotification } = require('./notificationController');

// Créer un nouveau ticket
exports.createTicket = async (req, res) => {
    try {
        const userId = req.utilisateur.id;
        const { subject, category, message, priority, relatedRental, relatedScooter } = req.body;
        
        if (!subject || !category || !message) {
            return res.status(400).json({ 
                statusCode: 400, 
                message: 'Sujet, catégorie et message sont requis' 
            });
        }
        
        const ticket = await SupportTicket.createTicket(
            userId,
            subject,
            category,
            message,
            { priority, relatedRental, relatedScooter }
        );
        
        res.status(201).json({
            statusCode: 201,
            message: 'Ticket créé avec succès',
            ticket
        });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur', details: [error.message] });
    }
};

// Obtenir les tickets de l'utilisateur
exports.getUserTickets = async (req, res) => {
    try {
        const userId = req.utilisateur.id;
        const { status, page = 1, limit = 10 } = req.query;
        
        const query = { user: userId };
        if (status) {
            query.status = status;
        }
        
        const tickets = await SupportTicket.find(query)
            .select('-messages')  // Exclure les messages pour la liste
            .sort({ createdAt: -1 })
            .skip((page - 1) * limit)
            .limit(parseInt(limit));
        
        const total = await SupportTicket.countDocuments(query);
        
        res.status(200).json({
            tickets,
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

// Obtenir les détails d'un ticket
exports.getTicketDetails = async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.utilisateur.id;
        const userRole = req.utilisateur.role;
        
        const query = { _id: id };
        // Si pas admin, vérifier que c'est bien le ticket de l'utilisateur
        if (userRole !== 'admin') {
            query.user = userId;
        }
        
        const ticket = await SupportTicket.findOne(query)
            .populate('user', 'username email')
            .populate('assignedTo', 'username email')
            .populate('messages.sender', 'username email role')
            .populate('relatedRental')
            .populate('relatedScooter');
        
        if (!ticket) {
            return res.status(404).json({ statusCode: 404, message: 'Ticket non trouvé' });
        }
        
        // Filtrer les notes internes pour les non-admin
        if (userRole !== 'admin') {
            ticket.messages = ticket.messages.filter(m => !m.isInternal);
        }
        
        res.status(200).json(ticket);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Ajouter un message au ticket
exports.addMessage = async (req, res) => {
    try {
        const { id } = req.params;
        const { content } = req.body;
        const userId = req.utilisateur.id;
        const userRole = req.utilisateur.role;
        const isStaff = userRole === 'admin';
        
        if (!content) {
            return res.status(400).json({ statusCode: 400, message: 'Message requis' });
        }
        
        const query = { _id: id };
        if (!isStaff) {
            query.user = userId;
        }
        
        const ticket = await SupportTicket.findOne(query);
        
        if (!ticket) {
            return res.status(404).json({ statusCode: 404, message: 'Ticket non trouvé' });
        }
        
        if (ticket.status === 'closed') {
            return res.status(400).json({ statusCode: 400, message: 'Ce ticket est fermé' });
        }
        
        await ticket.addMessage(userId, content, isStaff);
        
        // Notifier l'autre partie
        if (isStaff) {
            await createNotification(
                ticket.user,
                'system_alert',
                'Réponse à votre ticket',
                `Nouvelle réponse sur le ticket #${ticket.ticketNumber}`,
                { actionUrl: `/support/tickets/${ticket._id}` }
            );
        }
        
        res.status(200).json({ message: 'Message ajouté', ticket });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Noter le support (après résolution)
exports.rateTicket = async (req, res) => {
    try {
        const { id } = req.params;
        const { score, comment } = req.body;
        const userId = req.utilisateur.id;
        
        if (!score || score < 1 || score > 5) {
            return res.status(400).json({ statusCode: 400, message: 'Note entre 1 et 5 requise' });
        }
        
        const ticket = await SupportTicket.findOne({
            _id: id,
            user: userId,
            status: { $in: ['resolved', 'closed'] }
        });
        
        if (!ticket) {
            return res.status(404).json({ statusCode: 404, message: 'Ticket non trouvé ou non résolu' });
        }
        
        if (ticket.rating && ticket.rating.score) {
            return res.status(400).json({ statusCode: 400, message: 'Ticket déjà noté' });
        }
        
        await ticket.rate(score, comment);
        
        res.status(200).json({ message: 'Merci pour votre évaluation', ticket });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// --- Admin Routes ---

// Obtenir tous les tickets (Admin)
exports.getAllTickets = async (req, res) => {
    try {
        const { status, category, priority, page = 1, limit = 20 } = req.query;
        
        const query = {};
        if (status) query.status = status;
        if (category) query.category = category;
        if (priority) query.priority = priority;
        
        const tickets = await SupportTicket.find(query)
            .populate('user', 'username email')
            .populate('assignedTo', 'username')
            .select('-messages')
            .sort({ priority: -1, createdAt: -1 })
            .skip((page - 1) * limit)
            .limit(parseInt(limit));
        
        const total = await SupportTicket.countDocuments(query);
        
        // Stats rapides
        const stats = {
            open: await SupportTicket.countDocuments({ status: 'open' }),
            inProgress: await SupportTicket.countDocuments({ status: 'in_progress' }),
            waitingResponse: await SupportTicket.countDocuments({ status: 'waiting_response' }),
            urgent: await SupportTicket.countDocuments({ priority: 'urgent', status: { $nin: ['resolved', 'closed'] } })
        };
        
        res.status(200).json({
            tickets,
            stats,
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

// Assigner un ticket (Admin)
exports.assignTicket = async (req, res) => {
    try {
        const { id } = req.params;
        const { assignToId } = req.body;
        
        const ticket = await SupportTicket.findByIdAndUpdate(
            id,
            { 
                assignedTo: assignToId,
                status: 'in_progress'
            },
            { new: true }
        ).populate('assignedTo', 'username');
        
        if (!ticket) {
            return res.status(404).json({ statusCode: 404, message: 'Ticket non trouvé' });
        }
        
        res.status(200).json({ message: 'Ticket assigné', ticket });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Changer le statut d'un ticket (Admin)
exports.updateTicketStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;
        
        const validStatuses = ['open', 'in_progress', 'waiting_response', 'waiting_internal', 'resolved', 'closed'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ statusCode: 400, message: 'Statut invalide' });
        }
        
        const updateData = { status };
        if (status === 'resolved') {
            updateData.resolvedAt = new Date();
        } else if (status === 'closed') {
            updateData.closedAt = new Date();
        }
        
        const ticket = await SupportTicket.findByIdAndUpdate(id, updateData, { new: true });
        
        if (!ticket) {
            return res.status(404).json({ statusCode: 404, message: 'Ticket non trouvé' });
        }
        
        // Notifier l'utilisateur
        await createNotification(
            ticket.user,
            'system_alert',
            'Mise à jour de votre ticket',
            `Le statut de votre ticket #${ticket.ticketNumber} a été mis à jour`,
            { actionUrl: `/support/tickets/${ticket._id}` }
        );
        
        res.status(200).json({ message: 'Statut mis à jour', ticket });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};
