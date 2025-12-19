const mongoose = require('mongoose');
const schema = mongoose.Schema;

const maintenance = new schema({
  materielId: { type: schema.Types.ObjectId, ref: 'Materiel', required: true },
  trottinetteId: { type: schema.Types.ObjectId, required: true }, // ou String si vous préférez
  description: String,
  niveauPriorite: {
    type: String,
    enum: ['critique', 'normal'],
    default: 'normal'
  },
  statut: {
    type: String,
    enum: ['en_attente', 'en_cours', 'repare'],
    default: 'en_attente'
  },
  technicien: String, // nom ou ID du technicien
  dateCreation: {
    type: Date,
    default: Date.now
  },
  dateFin: Date
});

module.exports = mongoose.model('Maintenance', maintenance);
