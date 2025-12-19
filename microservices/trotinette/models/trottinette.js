const mongoose = require('mongoose');

const TrottinetteSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    // Valeur logique du QR code (texte ou URL encodée dans le QR)
    qrCode: {
      type: String,
      unique: true,
      sparse: true, // permet d'être unique mais autorise null / undefined
    },

    // ⬇️ ICI : champ séparé, au même niveau que qrCode
    // Lien vers l'image PNG générée du QR code
    qrCodeImageUrl: {
      type: String,
      default: null,
    },

    modeleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TrottinetteModele',
      required: true,
    },
    status: {
      type: String,
      enum: ['DISPO', 'EN_RIDE', 'EN_PANNE', 'HORS_SERVICE'],
      default: 'DISPO',
    },
    batteryLevel: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    zone: {
      type: String,
      required: true,
    },
    lastUpdateAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Trottinette', TrottinetteSchema);
