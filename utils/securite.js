const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'secretdev';

function hacherMotDePasse(motDePasse) {
  return crypto.createHash('sha256').update(motDePasse).digest('hex');
}

function comparerMotDePasse(texteClair, motDePasseHache) {
  return hacherMotDePasse(texteClair) === motDePasseHache;
}

function genererTokenJWT(utilisateur) {
  return jwt.sign(
    { id: utilisateur._id, role: utilisateur.role },
    JWT_SECRET,
    { expiresIn: '1h' }
  );
}

function genererCodeReinitialisation() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

module.exports = {
  JWT_SECRET,
  hacherMotDePasse,
  comparerMotDePasse,
  genererTokenJWT,
  genererCodeReinitialisation
};
