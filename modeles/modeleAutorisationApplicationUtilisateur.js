const mongoose = require('mongoose');

const userAppAuthorizationSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    app: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'ConnectedApp',
        required: true
    },
    scopes: [{
        type: String
    }],
    revokedAt: {
        type: Date,
        default: null
    }
}, {
    timestamps: true
});

// Unique active authorization per user-app pair
userAppAuthorizationSchema.index({ user: 1, app: 1 }, { unique: true });

module.exports = mongoose.model('UserAppAuthorization', userAppAuthorizationSchema);
