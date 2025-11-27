const mongoose = require('mongoose');

const ticketMessageSchema = new mongoose.Schema({
    sender: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    content: {
        type: String,
        required: true,
        trim: true,
        maxlength: 5000
    },
    attachments: [{
        filename: String,
        url: String,
        mimeType: String,
        size: Number
    }],
    isStaff: {
        type: Boolean,
        default: false
    },
    isInternal: {
        type: Boolean,
        default: false // Notes internes visibles uniquement par le staff
    }
}, {
    timestamps: true
});

const supportTicketSchema = new mongoose.Schema({
    ticketNumber: {
        type: String,
        unique: true
    },
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, "L'utilisateur est requis"]
    },
    subject: {
        type: String,
        required: [true, "Le sujet est requis"],
        trim: true,
        maxlength: 200
    },
    category: {
        type: String,
        enum: [
            'technical',      // Problème technique
            'billing',        // Facturation
            'rental_issue',   // Problème de location
            'scooter_damage', // Dommage trottinette
            'account',        // Compte utilisateur
            'refund',         // Remboursement
            'feedback',       // Suggestion/Feedback
            'safety',         // Sécurité
            'other'           // Autre
        ],
        required: [true, "La catégorie est requise"]
    },
    priority: {
        type: String,
        enum: ['low', 'medium', 'high', 'urgent'],
        default: 'medium'
    },
    status: {
        type: String,
        enum: [
            'open',              // Nouveau ticket
            'in_progress',       // En cours de traitement
            'waiting_response',  // En attente de réponse client
            'waiting_internal',  // En attente d'action interne
            'resolved',          // Résolu
            'closed'             // Fermé
        ],
        default: 'open'
    },
    messages: [ticketMessageSchema],
    assignedTo: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null
    },
    relatedRental: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Location',
        default: null
    },
    relatedScooter: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Trottinette',
        default: null
    },
    tags: [{
        type: String,
        trim: true
    }],
    rating: {
        score: {
            type: Number,
            min: 1,
            max: 5
        },
        comment: String,
        ratedAt: Date
    },
    firstResponseAt: {
        type: Date,
        default: null
    },
    resolvedAt: {
        type: Date,
        default: null
    },
    closedAt: {
        type: Date,
        default: null
    },
    escalatedAt: {
        type: Date,
        default: null
    },
    escalationLevel: {
        type: Number,
        default: 0
    }
}, {
    timestamps: true
});

// Générer un numéro de ticket unique
supportTicketSchema.pre('save', async function(next) {
    if (!this.ticketNumber) {
        const date = new Date();
        const year = date.getFullYear().toString().slice(-2);
        const month = (date.getMonth() + 1).toString().padStart(2, '0');
        const count = await this.constructor.countDocuments() + 1;
        this.ticketNumber = `TKT-${year}${month}-${count.toString().padStart(5, '0')}`;
    }
    next();
});

// Index pour des requêtes rapides
supportTicketSchema.index({ user: 1, status: 1, createdAt: -1 });
supportTicketSchema.index({ assignedTo: 1, status: 1 });
supportTicketSchema.index({ ticketNumber: 1 });
supportTicketSchema.index({ category: 1, priority: 1 });

// Méthode statique pour créer un ticket
supportTicketSchema.statics.createTicket = async function(userId, subject, category, initialMessage, options = {}) {
    const ticket = new this({
        user: userId,
        subject,
        category,
        priority: options.priority || 'medium',
        relatedRental: options.relatedRental,
        relatedScooter: options.relatedScooter,
        messages: [{
            sender: userId,
            content: initialMessage,
            isStaff: false
        }]
    });
    return await ticket.save();
};

// Méthode pour ajouter un message
supportTicketSchema.methods.addMessage = async function(senderId, content, isStaff = false, attachments = []) {
    this.messages.push({
        sender: senderId,
        content,
        isStaff,
        attachments
    });
    
    // Mettre à jour le statut
    if (isStaff && !this.firstResponseAt) {
        this.firstResponseAt = new Date();
    }
    
    if (isStaff) {
        this.status = 'waiting_response';
    } else {
        this.status = 'in_progress';
    }
    
    return await this.save();
};

// Méthode pour résoudre le ticket
supportTicketSchema.methods.resolve = async function() {
    this.status = 'resolved';
    this.resolvedAt = new Date();
    return await this.save();
};

// Méthode pour fermer le ticket
supportTicketSchema.methods.close = async function() {
    this.status = 'closed';
    this.closedAt = new Date();
    return await this.save();
};

// Méthode pour noter le support
supportTicketSchema.methods.rate = async function(score, comment) {
    this.rating = {
        score,
        comment,
        ratedAt: new Date()
    };
    return await this.save();
};

module.exports = mongoose.model('SupportTicket', supportTicketSchema);
