const mongoose = require('mongoose');

const userRelationSchema = new mongoose.Schema({
    // L'utilisateur qui initie la relation
    initiator: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, "L'initiateur est requis"]
    },
    // L'utilisateur cible de la relation
    target: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, "La cible est requise"]
    },
    type: {
        type: String,
        enum: [
            'follow',     // Suivre un utilisateur
            'block',      // Bloquer un utilisateur
            'mute',       // Masquer les notifications
            'favorite'    // Ajouter aux favoris
        ],
        required: [true, "Le type de relation est requis"]
    },
    status: {
        type: String,
        enum: ['active', 'removed'],
        default: 'active'
    },
    metadata: {
        blockedReason: String,
        muteUntil: Date
    }
}, {
    timestamps: true
});

// Index unique pour éviter les doublons
userRelationSchema.index({ initiator: 1, target: 1, type: 1 }, { unique: true });
userRelationSchema.index({ target: 1, type: 1 });

// Validation: on ne peut pas se suivre/bloquer soi-même
userRelationSchema.pre('save', function(next) {
    if (this.initiator.toString() === this.target.toString()) {
        next(new Error('Impossible de créer une relation avec soi-même'));
    }
    next();
});

// Méthode statique pour suivre un utilisateur
userRelationSchema.statics.follow = async function(initiatorId, targetId) {
    return await this.findOneAndUpdate(
        { initiator: initiatorId, target: targetId, type: 'follow' },
        { status: 'active' },
        { upsert: true, new: true }
    );
};

// Méthode statique pour ne plus suivre
userRelationSchema.statics.unfollow = async function(initiatorId, targetId) {
    return await this.findOneAndUpdate(
        { initiator: initiatorId, target: targetId, type: 'follow' },
        { status: 'removed' }
    );
};

// Méthode statique pour bloquer un utilisateur
userRelationSchema.statics.block = async function(initiatorId, targetId, reason = null) {
    // Supprimer aussi le follow si existant
    await this.findOneAndUpdate(
        { initiator: initiatorId, target: targetId, type: 'follow' },
        { status: 'removed' }
    );
    
    return await this.findOneAndUpdate(
        { initiator: initiatorId, target: targetId, type: 'block' },
        { 
            status: 'active',
            'metadata.blockedReason': reason
        },
        { upsert: true, new: true }
    );
};

// Méthode statique pour débloquer
userRelationSchema.statics.unblock = async function(initiatorId, targetId) {
    return await this.findOneAndUpdate(
        { initiator: initiatorId, target: targetId, type: 'block' },
        { status: 'removed' }
    );
};

// Méthode statique pour vérifier si bloqué
userRelationSchema.statics.isBlocked = async function(userId1, userId2) {
    const block = await this.findOne({
        $or: [
            { initiator: userId1, target: userId2, type: 'block', status: 'active' },
            { initiator: userId2, target: userId1, type: 'block', status: 'active' }
        ]
    });
    return !!block;
};

// Méthode statique pour vérifier si suit
userRelationSchema.statics.isFollowing = async function(initiatorId, targetId) {
    const follow = await this.findOne({
        initiator: initiatorId,
        target: targetId,
        type: 'follow',
        status: 'active'
    });
    return !!follow;
};

// Méthode statique pour obtenir les followers
userRelationSchema.statics.getFollowers = async function(userId) {
    return await this.find({
        target: userId,
        type: 'follow',
        status: 'active'
    }).populate('initiator', 'username email avatar');
};

// Méthode statique pour obtenir les following
userRelationSchema.statics.getFollowing = async function(userId) {
    return await this.find({
        initiator: userId,
        type: 'follow',
        status: 'active'
    }).populate('target', 'username email avatar');
};

// Méthode statique pour obtenir les utilisateurs bloqués
userRelationSchema.statics.getBlockedUsers = async function(userId) {
    return await this.find({
        initiator: userId,
        type: 'block',
        status: 'active'
    }).populate('target', 'username email');
};

// Méthode statique pour compter followers/following
userRelationSchema.statics.getCounts = async function(userId) {
    const [followersCount, followingCount] = await Promise.all([
        this.countDocuments({ target: userId, type: 'follow', status: 'active' }),
        this.countDocuments({ initiator: userId, type: 'follow', status: 'active' })
    ]);
    return { followersCount, followingCount };
};

module.exports = mongoose.model('UserRelation', userRelationSchema);
