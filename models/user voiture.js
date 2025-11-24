const mongo = require('mongoose');
const Schema = mongo.Schema;

const Voiture = new Schema({
  couleur: String,
  email: String,
  cin: Number
});

// 👇 le "s" est très important ici
module.exports = mongo.model('User', User);
