const mongoose = require('mongoose');
const schema = mongoose.Schema;

const materiel = new schema({
  nom: String,            // ex: Batterie 36V
  type: String,           // ex: électronique, mécanique
  etat: {                 // fonctionnel ou defectueux
    type: String,
    enum: ['fonctionnel', 'defectueux'],
    default: 'fonctionnel'
  },
  quantite: Number,       // nombre de pièces en stock
  dateAjout: {            // date d’ajout au stock
    type: Date,
    default: Date.now
  },
  prix: Number            // prix unitaire
});

module.exports = mongoose.model('Materiel', materiel);
