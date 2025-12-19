// models/reservation.js
const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const reservationSchema = new Schema({
  planningId: {
    type: Schema.Types.ObjectId,
    ref: 'Planning',
    required: true
  },
  //scooterId: {
   // type: Schema.Types.ObjectId,
   // ref: 'Scooter',
    //required: true
  //},
  startTime: {
    type: Date,
    required: true
  },
  endTime: {
    type: Date,
    required: true
  },
  distance: {
    type: Number,
    required: true,
    min: 0
  },
  price: {
    type: Number,
    required: true,
    min: 0
  },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'cancelled', 'completed'],
    default: 'confirmed'
  }
}, {
  timestamps: true
});

// Index pour les recherches fréquentes
reservationSchema.index({ planningId: 1, startTime: 1, endTime: 1 });
reservationSchema.index({ scooterId: 1, startTime: 1, endTime: 1 });

module.exports = mongoose.model('Reservation', reservationSchema);