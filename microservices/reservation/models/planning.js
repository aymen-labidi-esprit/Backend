const mongoose = require('mongoose');

const timeSlotSchema = new mongoose.Schema({
  start: {
    hour: { type: Number, required: true, min: 0, max: 23 },
    minute: { type: Number, required: true, min: 0, max: 59 }
  },
  end: {
    hour: { type: Number, required: true, min: 0, max: 23 },
    minute: { type: Number, required: true, min: 0, max: 59 }
  }
});

const planningSchema = new mongoose.Schema({
  date: { 
    type: String,  // Garder en String pour le format simple
    required: true,
    unique: true,
    validate: {
      validator: function(v) {
        // Vérifier le format YYYY-MM-DD
        return /^\d{4}-\d{2}-\d{2}$/.test(v);
      },
      message: props => `${props.value} n'est pas une date valide au format YYYY-MM-DD`
    }
  },
  totalScooters: { type: Number, required: true, min: 1 },
  timeSlots: [timeSlotSchema],
  availableScooters: { type: Number, default: 0 },
  reservations: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Reservation'
  }]
}, { timestamps: true });

// Suppression de la validation de chevauchement des créneaux
// car elle n'est plus nécessaire avec le nouveau format de date

module.exports = mongoose.model('Planning', planningSchema);