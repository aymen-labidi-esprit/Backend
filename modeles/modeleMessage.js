const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, "L'expéditeur est requis"]
  },
  receiver: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, "Le destinataire est requis"]
  },
  thread: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Thread',
    required: [true, "Le fil de discussion est requis"]
  },
  content: {
    type: String,
    required: [true, "Le contenu est requis"],
    trim: true,
    minlength: 1
  },
  readAt: {
    type: Date,
    default: null
  },
  // ScootAdmin Pro Extensions
  isAiGenerated: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Message', messageSchema);
