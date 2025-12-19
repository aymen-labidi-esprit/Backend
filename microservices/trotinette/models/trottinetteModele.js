const mongoose = require('mongoose');

const TrottinetteModeleSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    maxSpeedKmH: {
      type: Number,
      required: true,
    },
    autonomyKm: {
      type: Number,
      required: true,
    },
    minBatteryForUse: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    recommendedZone: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('TrottinetteModele', TrottinetteModeleSchema);
