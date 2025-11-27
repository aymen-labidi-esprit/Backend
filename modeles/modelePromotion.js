const mongoose = require('mongoose');

const promotionUsageSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    rental: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Location'
    },
    discountApplied: {
        type: Number,
        required: true
    }
}, {
    timestamps: true
});

const promotionSchema = new mongoose.Schema({
    code: {
        type: String,
        required: [true, "Le code promo est requis"],
        unique: true,
        uppercase: true,
        trim: true,
        minlength: 4,
        maxlength: 20
    },
    name: {
        type: String,
        required: [true, "Le nom de la promotion est requis"],
        trim: true
    },
    description: {
        type: String,
        trim: true
    },
    type: {
        type: String,
        enum: [
            'percentage',    // Pourcentage de réduction
            'fixed',         // Montant fixe
            'free_minutes',  // Minutes gratuites
            'free_ride'      // Trajet gratuit
        ],
        required: [true, "Le type de promotion est requis"]
    },
    value: {
        type: Number,
        required: [true, "La valeur est requise"],
        min: 0
    },
    // Conditions d'utilisation
    conditions: {
        minRentalDuration: {
            type: Number,  // Durée minimum en minutes
            default: 0
        },
        minRentalAmount: {
            type: Number,  // Montant minimum en euros
            default: 0
        },
        maxDiscount: {
            type: Number,  // Plafond de réduction en euros
            default: null
        },
        firstRentalOnly: {
            type: Boolean,
            default: false
        },
        weekendOnly: {
            type: Boolean,
            default: false
        },
        specificDays: [{
            type: Number,  // 0-6 (Dimanche-Samedi)
        }],
        specificHours: {
            start: Number,  // 0-23
            end: Number
        }
    },
    // Limites d'utilisation
    limits: {
        totalUsage: {
            type: Number,  // Nombre total d'utilisations autorisées
            default: null  // null = illimité
        },
        perUserUsage: {
            type: Number,  // Nombre d'utilisations par utilisateur
            default: 1
        }
    },
    // Statistiques d'utilisation
    usage: {
        count: {
            type: Number,
            default: 0
        },
        totalDiscountGiven: {
            type: Number,
            default: 0
        }
    },
    usageHistory: [promotionUsageSchema],
    // Ciblage
    targeting: {
        allUsers: {
            type: Boolean,
            default: true
        },
        specificUsers: [{
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        }],
        newUsersOnly: {
            type: Boolean,
            default: false
        },
        userSegment: {
            type: String,
            enum: ['all', 'new', 'inactive', 'vip', 'specific'],
            default: 'all'
        }
    },
    // Validité
    validFrom: {
        type: Date,
        required: [true, "La date de début est requise"]
    },
    validUntil: {
        type: Date,
        required: [true, "La date de fin est requise"]
    },
    isActive: {
        type: Boolean,
        default: true
    },
    // Métadonnées
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    campaign: {
        type: String,
        default: null  // Nom de la campagne marketing
    }
}, {
    timestamps: true
});

// Index
promotionSchema.index({ code: 1 });
promotionSchema.index({ isActive: 1, validFrom: 1, validUntil: 1 });
promotionSchema.index({ 'targeting.specificUsers': 1 });

// Méthode pour vérifier si le code est valide
promotionSchema.methods.isValidNow = function() {
    const now = new Date();
    return (
        this.isActive &&
        now >= this.validFrom &&
        now <= this.validUntil &&
        (this.limits.totalUsage === null || this.usage.count < this.limits.totalUsage)
    );
};

// Méthode pour vérifier si un utilisateur peut utiliser le code
promotionSchema.methods.canBeUsedBy = async function(userId) {
    // Vérifier validité globale
    if (!this.isValidNow()) {
        return { valid: false, reason: 'Code expiré ou inactif' };
    }
    
    // Vérifier ciblage
    if (!this.targeting.allUsers) {
        const isTargeted = this.targeting.specificUsers.some(
            id => id.toString() === userId.toString()
        );
        if (!isTargeted) {
            return { valid: false, reason: 'Code non disponible pour cet utilisateur' };
        }
    }
    
    // Vérifier limite par utilisateur
    const userUsageCount = this.usageHistory.filter(
        u => u.user.toString() === userId.toString()
    ).length;
    
    if (userUsageCount >= this.limits.perUserUsage) {
        return { valid: false, reason: 'Limite d\'utilisation atteinte' };
    }
    
    // Vérifier newUsersOnly
    if (this.targeting.newUsersOnly) {
        const Location = mongoose.model('Location');
        const previousRentals = await Location.countDocuments({ user: userId });
        if (previousRentals > 0) {
            return { valid: false, reason: 'Code réservé aux nouveaux utilisateurs' };
        }
    }
    
    return { valid: true };
};

// Méthode pour calculer la réduction
promotionSchema.methods.calculateDiscount = function(rentalAmount, rentalDuration) {
    // Vérifier les conditions
    if (rentalDuration < this.conditions.minRentalDuration) {
        return { discount: 0, reason: 'Durée minimum non atteinte' };
    }
    if (rentalAmount < this.conditions.minRentalAmount) {
        return { discount: 0, reason: 'Montant minimum non atteint' };
    }
    
    let discount = 0;
    
    switch (this.type) {
        case 'percentage':
            discount = rentalAmount * (this.value / 100);
            break;
        case 'fixed':
            discount = this.value;
            break;
        case 'free_minutes':
            // Calculer la valeur des minutes gratuites
            const pricePerMinute = rentalAmount / rentalDuration;
            discount = Math.min(this.value * pricePerMinute, rentalAmount);
            break;
        case 'free_ride':
            discount = rentalAmount;
            break;
    }
    
    // Appliquer le plafond
    if (this.conditions.maxDiscount !== null) {
        discount = Math.min(discount, this.conditions.maxDiscount);
    }
    
    // Ne pas dépasser le montant total
    discount = Math.min(discount, rentalAmount);
    
    return { discount: Math.round(discount * 100) / 100 };
};

// Méthode pour enregistrer une utilisation
promotionSchema.methods.recordUsage = async function(userId, rentalId, discountApplied) {
    this.usageHistory.push({
        user: userId,
        rental: rentalId,
        discountApplied
    });
    this.usage.count += 1;
    this.usage.totalDiscountGiven += discountApplied;
    
    return await this.save();
};

// Méthode statique pour valider un code
promotionSchema.statics.validateCode = async function(code, userId, rentalAmount = 0, rentalDuration = 0) {
    const promo = await this.findOne({ code: code.toUpperCase() });
    
    if (!promo) {
        return { valid: false, reason: 'Code invalide' };
    }
    
    const canUse = await promo.canBeUsedBy(userId);
    if (!canUse.valid) {
        return canUse;
    }
    
    const { discount, reason } = promo.calculateDiscount(rentalAmount, rentalDuration);
    if (discount === 0 && reason) {
        return { valid: false, reason };
    }
    
    return {
        valid: true,
        promotion: promo,
        discount,
        finalAmount: rentalAmount - discount
    };
};

module.exports = mongoose.model('Promotion', promotionSchema);
