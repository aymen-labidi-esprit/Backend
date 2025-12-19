const mongoose = require('mongoose');
const schema = mongoose.Schema;

const participationSchema = new schema({
  event: { type: schema.Types.ObjectId, ref: 'Event', required: true },
  fullName: { type: String, required: true },
  email: { type: String, required: true },
  registeredAt: { type: Date, default: Date.now },
  status: {
    type: String,
    enum: ['CONFIRMED', 'CANCELLED'],
    default: 'CONFIRMED'
  }
}, { timestamps: true });

module.exports = mongoose.model('Participation', participationSchema);
