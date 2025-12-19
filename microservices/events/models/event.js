const mongoose = require('mongoose');
const schema = mongoose.Schema;

const eventSchema = new schema({
  title: { type: String, required: true },
  description: { type: String },
  location: { type: String, required: true },
  startDate: { type: Date, required: true },
  endDate: { type: Date },
  capacity: { type: Number, default: 0 },
  status: {
    type: String,
    enum: ['OPEN', 'CLOSED', 'CANCELLED'],
    default: 'OPEN'
  }
}, { timestamps: true });

module.exports = mongoose.model('Event', eventSchema);
