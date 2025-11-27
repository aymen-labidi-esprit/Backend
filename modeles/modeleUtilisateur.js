const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  email: {
    type: String,
    required: [true, "L'email est requis"],
    unique: true,
    trim: true,
    lowercase: true
  },
  username: {
    type: String,
    required: [true, "Le nom d'utilisateur est requis"],
    unique: true,
    trim: true
  },
  passwordHash: {
    type: String,
    required: [true, "Le mot de passe est requis"]
  },
  firstName: {
    type: String,
    trim: true
  },
  lastName: {
    type: String,
    trim: true
  },
  role: {
    type: String,
    enum: ['user', 'admin'],
    default: 'user'
  },
  isEmailVerified: {
    type: Boolean,
    default: false
  },
  verificationToken: {
    type: String,
    default: null
  },
  verificationTokenExpires: {
    type: Date,
    default: null
  },
  resetPasswordToken: {
    type: String,
    default: null
  },
  resetPasswordExpires: {
    type: Date,
    default: null
  },
  status: {
    type: String,
    enum: ['ACTIVE', 'PENDING', 'LOCKED', 'DELETED', 'SUSPENDED'], // Added SUSPENDED
    default: 'ACTIVE'
  },
  language: {
    type: String,
    default: 'fr'
  },
  // ScootAdmin Pro Extensions
  riskScore: {
    type: String,
    enum: ['Faible', 'Moyen', 'Élevé'],
    default: 'Faible'
  },
  walletBalance: {
    type: Number,
    default: 0
  },
  joinDate: {
    type: Date,
    default: Date.now
  },
  currentRideId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Rental',
    default: null
  },
  lastLocation: {
    lat: Number,
    lng: Number,
    address: String,
    lastUpdate: Date
  },
  telemetry: {
    batteryLevel: Number,
    speed: Number,
    distanceTraveled: Number,
    co2Saved: Number
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('User', userSchema);
