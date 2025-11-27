const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

// ==================== USER SCHEMA ====================
const userSchema = new mongoose.Schema({
    // Basic info
    email: {
        type: String,
        required: [true, "L'email est requis"],
        unique: true,
        lowercase: true,
        trim: true,
        match: [/^\S+@\S+\.\S+$/, 'Email invalide']
    },
    username: {
        type: String,
        required: [true, "Le nom d'utilisateur est requis"],
        unique: true,
        trim: true,
        minlength: 3,
        maxlength: 30
    },
    passwordHash: {
        type: String,
        required: [true, 'Le mot de passe est requis']
    },
    
    // Profile info
    firstName: { type: String, trim: true, maxlength: 50 },
    lastName: { type: String, trim: true, maxlength: 50 },
    phoneNumber: {
        type: String,
        trim: true,
        match: [/^\+?[1-9]\d{1,14}$/, 'Numéro de téléphone invalide']
    },
    dateOfBirth: { type: Date },
    gender: { type: String, enum: ['male', 'female', 'other', 'prefer_not_to_say'] },
    bio: { type: String, maxlength: 500 },
    
    // Avatar / Profile Picture
    avatar: {
        url: { type: String, default: null },
        key: { type: String, default: null },  // Storage key for deletion
        thumbnailUrl: { type: String, default: null },
        updatedAt: { type: Date }
    },
    
    // Address
    address: {
        street: String,
        city: String,
        state: String,
        postalCode: String,
        country: { type: String, default: 'France' },
        coordinates: {
            lat: Number,
            lng: Number
        }
    },
    
    // Role & Status
    role: {
        type: String,
        enum: ['user', 'admin', 'moderator', 'support'],
        default: 'user'
    },
    status: {
        type: String,
        enum: ['ACTIVE', 'INACTIVE', 'SUSPENDED', 'LOCKED', 'DELETED', 'PENDING_VERIFICATION'],
        default: 'PENDING_VERIFICATION'
    },
    
    // Email verification
    isEmailVerified: { type: Boolean, default: false },
    verificationToken: String,
    verificationTokenExpires: Date,
    emailVerifiedAt: Date,
    
    // Password reset
    resetPasswordToken: String,
    resetPasswordExpires: Date,
    passwordChangedAt: Date,
    
    // Two-Factor Authentication
    twoFactorEnabled: { type: Boolean, default: false },
    twoFactorSecret: String,
    twoFactorBackupCodes: [String],
    
    // Security
    riskScore: {
        type: String,
        enum: ['LOW', 'MEDIUM', 'HIGH'],
        default: 'LOW'
    },
    failedLoginAttempts: { type: Number, default: 0 },
    lockoutUntil: Date,
    lastLoginAt: Date,
    lastLoginIp: String,
    lastLoginDevice: String,
    
    // Login history
    loginHistory: [{
        timestamp: { type: Date, default: Date.now },
        ip: String,
        device: String,
        location: String,
        success: Boolean
    }],
    
    // Wallet
    walletBalance: { type: Number, default: 0, min: 0 },
    
    // Preferences
    preferences: {
        language: { type: String, default: 'fr' },
        currency: { type: String, default: 'EUR' },
        timezone: { type: String, default: 'Europe/Paris' },
        theme: { type: String, enum: ['light', 'dark', 'auto'], default: 'auto' },
        notifications: {
            email: { type: Boolean, default: true },
            push: { type: Boolean, default: true },
            sms: { type: Boolean, default: false },
            marketing: { type: Boolean, default: false },
            newMessage: { type: Boolean, default: true },
            friendRequest: { type: Boolean, default: true },
            rentalUpdates: { type: Boolean, default: true },
            promotions: { type: Boolean, default: true }
        },
        privacy: {
            showOnlineStatus: { type: Boolean, default: true },
            showLastSeen: { type: Boolean, default: true },
            showLocation: { type: Boolean, default: false },
            allowFriendRequests: { type: Boolean, default: true },
            profileVisibility: { type: String, enum: ['public', 'friends', 'private'], default: 'public' }
        }
    },
    
    // Third-party OAuth
    oauth: {
        google: {
            id: String,
            email: String,
            accessToken: String,
            refreshToken: String
        },
        facebook: {
            id: String,
            email: String,
            accessToken: String
        },
        apple: {
            id: String,
            email: String
        }
    },
    
    // Stats
    stats: {
        totalRentals: { type: Number, default: 0 },
        totalSpent: { type: Number, default: 0 },
        totalDistance: { type: Number, default: 0 },
        avgRating: { type: Number, default: 0 },
        reviewsReceived: { type: Number, default: 0 },
        reviewsGiven: { type: Number, default: 0 }
    },
    
    // Telemetry
    telemetry: {
        lastLocation: {
            lat: Number,
            lng: Number,
            updatedAt: Date
        },
        appVersion: String,
        deviceType: String,
        os: String
    },
    
    // Soft delete
    isDeleted: { type: Boolean, default: false },
    deletedAt: Date,
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    deleteReason: String,
    
    // GDPR
    gdprConsent: {
        given: { type: Boolean, default: false },
        timestamp: Date,
        version: String
    },
    dataExportRequests: [{
        requestedAt: Date,
        completedAt: Date,
        downloadUrl: String,
        expiresAt: Date
    }]
}, {
    timestamps: true
});

// ==================== INDEXES ====================
userSchema.index({ email: 1 });
userSchema.index({ username: 1 });
userSchema.index({ status: 1, isDeleted: 1 });
userSchema.index({ 'oauth.google.id': 1 });
userSchema.index({ 'oauth.facebook.id': 1 });
userSchema.index({ createdAt: -1 });

// ==================== VIRTUALS ====================
userSchema.virtual('fullName').get(function() {
    if (this.firstName && this.lastName) {
        return `${this.firstName} ${this.lastName}`;
    }
    return this.username;
});

userSchema.virtual('isLocked').get(function() {
    return this.lockoutUntil && this.lockoutUntil > new Date();
});

userSchema.virtual('age').get(function() {
    if (!this.dateOfBirth) return null;
    const today = new Date();
    const birthDate = new Date(this.dateOfBirth);
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
        age--;
    }
    return age;
});

// ==================== PRE-SAVE ====================
userSchema.pre('save', function(next) {
    // Don't return deleted users in queries by default
    if (this.isDeleted && this.status !== 'DELETED') {
        this.status = 'DELETED';
    }
    next();
});

// ==================== METHODS ====================

// Check password
userSchema.methods.comparePassword = async function(candidatePassword) {
    return await bcrypt.compare(candidatePassword, this.passwordHash);
};

// Record login attempt
userSchema.methods.recordLoginAttempt = async function(success, ip, device, location) {
    if (success) {
        this.failedLoginAttempts = 0;
        this.lockoutUntil = null;
        this.lastLoginAt = new Date();
        this.lastLoginIp = ip;
        this.lastLoginDevice = device;
    } else {
        this.failedLoginAttempts += 1;
        
        // Lock account after 5 failed attempts
        if (this.failedLoginAttempts >= 5) {
            this.lockoutUntil = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes
            this.status = 'LOCKED';
        }
    }
    
    // Add to login history (keep last 20)
    this.loginHistory.unshift({
        timestamp: new Date(),
        ip,
        device,
        location,
        success
    });
    
    if (this.loginHistory.length > 20) {
        this.loginHistory = this.loginHistory.slice(0, 20);
    }
    
    return await this.save();
};

// Unlock account
userSchema.methods.unlock = async function() {
    this.failedLoginAttempts = 0;
    this.lockoutUntil = null;
    if (this.status === 'LOCKED') {
        this.status = 'ACTIVE';
    }
    return await this.save();
};

// Soft delete
userSchema.methods.softDelete = async function(deletedBy = null, reason = '') {
    this.isDeleted = true;
    this.deletedAt = new Date();
    this.deletedBy = deletedBy;
    this.deleteReason = reason;
    this.status = 'DELETED';
    
    // Anonymize personal data
    this.email = `deleted_${this._id}@anonymous.com`;
    this.username = `deleted_${this._id}`;
    this.firstName = 'Utilisateur';
    this.lastName = 'Supprimé';
    this.phoneNumber = null;
    this.avatar = { url: null, key: null };
    this.address = {};
    
    return await this.save();
};

// Restore deleted user
userSchema.methods.restore = async function() {
    // Note: Personal data cannot be restored after anonymization
    this.isDeleted = false;
    this.deletedAt = null;
    this.deletedBy = null;
    this.deleteReason = null;
    this.status = 'ACTIVE';
    
    return await this.save();
};

// Update avatar
userSchema.methods.updateAvatar = async function(url, key, thumbnailUrl = null) {
    this.avatar = {
        url,
        key,
        thumbnailUrl: thumbnailUrl || url,
        updatedAt: new Date()
    };
    return await this.save();
};

// Remove avatar
userSchema.methods.removeAvatar = async function() {
    const oldKey = this.avatar?.key;
    this.avatar = { url: null, key: null, thumbnailUrl: null };
    await this.save();
    return oldKey; // Return old key for deletion from storage
};

// Enable 2FA
userSchema.methods.enable2FA = async function(secret, backupCodes) {
    this.twoFactorEnabled = true;
    this.twoFactorSecret = secret;
    this.twoFactorBackupCodes = backupCodes;
    return await this.save();
};

// Disable 2FA
userSchema.methods.disable2FA = async function() {
    this.twoFactorEnabled = false;
    this.twoFactorSecret = null;
    this.twoFactorBackupCodes = [];
    return await this.save();
};

// Use backup code
userSchema.methods.useBackupCode = async function(code) {
    const index = this.twoFactorBackupCodes.indexOf(code);
    if (index === -1) return false;
    
    this.twoFactorBackupCodes.splice(index, 1);
    await this.save();
    return true;
};

// Update preferences
userSchema.methods.updatePreferences = async function(updates) {
    Object.keys(updates).forEach(key => {
        if (typeof updates[key] === 'object' && this.preferences[key]) {
            Object.assign(this.preferences[key], updates[key]);
        } else {
            this.preferences[key] = updates[key];
        }
    });
    return await this.save();
};

// Update stats
userSchema.methods.updateStats = async function(updates) {
    Object.keys(updates).forEach(key => {
        if (typeof updates[key] === 'number') {
            this.stats[key] = (this.stats[key] || 0) + updates[key];
        }
    });
    return await this.save();
};

// Get public profile
userSchema.methods.getPublicProfile = function() {
    return {
        id: this._id,
        username: this.username,
        firstName: this.firstName,
        avatar: this.avatar?.url,
        bio: this.bio,
        stats: {
            avgRating: this.stats.avgRating,
            reviewsReceived: this.stats.reviewsReceived,
            totalRentals: this.stats.totalRentals
        },
        createdAt: this.createdAt
    };
};

// ==================== STATICS ====================

// Find active users (exclude deleted)
userSchema.statics.findActive = function(query = {}) {
    return this.find({ ...query, isDeleted: { $ne: true } });
};

// Find by email (active only)
userSchema.statics.findByEmail = function(email) {
    return this.findOne({ email: email.toLowerCase(), isDeleted: { $ne: true } });
};

// Find by OAuth
userSchema.statics.findByOAuth = function(provider, id) {
    return this.findOne({ 
        [`oauth.${provider}.id`]: id, 
        isDeleted: { $ne: true } 
    });
};

// Search users
userSchema.statics.search = async function(query, options = {}) {
    const { limit = 20, page = 1, excludeIds = [] } = options;
    
    const searchQuery = {
        isDeleted: { $ne: true },
        status: 'ACTIVE',
        _id: { $nin: excludeIds },
        $or: [
            { username: { $regex: query, $options: 'i' } },
            { firstName: { $regex: query, $options: 'i' } },
            { lastName: { $regex: query, $options: 'i' } },
            { email: { $regex: query, $options: 'i' } }
        ]
    };
    
    return await this.find(searchQuery)
        .select('username firstName lastName avatar')
        .limit(limit)
        .skip((page - 1) * limit);
};

// Get user stats (admin)
userSchema.statics.getStats = async function() {
    const now = new Date();
    const today = new Date(now.setHours(0, 0, 0, 0));
    const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    
    const [total, active, newToday, newThisMonth, byStatus, byRole] = await Promise.all([
        this.countDocuments({ isDeleted: { $ne: true } }),
        this.countDocuments({ status: 'ACTIVE', isDeleted: { $ne: true } }),
        this.countDocuments({ createdAt: { $gte: today }, isDeleted: { $ne: true } }),
        this.countDocuments({ createdAt: { $gte: thisMonth }, isDeleted: { $ne: true } }),
        this.aggregate([
            { $match: { isDeleted: { $ne: true } } },
            { $group: { _id: '$status', count: { $sum: 1 } } }
        ]),
        this.aggregate([
            { $match: { isDeleted: { $ne: true } } },
            { $group: { _id: '$role', count: { $sum: 1 } } }
        ])
    ]);
    
    return {
        total,
        active,
        newToday,
        newThisMonth,
        byStatus: Object.fromEntries(byStatus.map(s => [s._id, s.count])),
        byRole: Object.fromEntries(byRole.map(r => [r._id, r.count]))
    };
};

module.exports = mongoose.model('User', userSchema);
