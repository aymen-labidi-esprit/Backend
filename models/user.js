const mongo = require('mongoose');
const Schema = mongo.Schema;

const User = new Schema({
  username: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  cin: { type: Number, required: true },
  password: { type: String, required: true },
  role: { type: String, default: 'utilisateur' },
  resetCode: { type: String, default: null }
}, { timestamps: true });

// 👇 le "s" est très important ici
module.exports = mongo.model('User', User);
