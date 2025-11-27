const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const SALT_ROUNDS = 10;
const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_key_123';
const JWT_EXPIRES_IN = '1h';

/**
 * Hache un mot de passe en utilisant bcrypt.
 * @param {string} motDePasse - Le mot de passe en clair.
 * @returns {Promise<string>} - Le hash du mot de passe.
 */
async function hacherMotDePasse(motDePasse) {
  return await bcrypt.hash(motDePasse, SALT_ROUNDS);
}

/**
 * Compare un mot de passe en clair avec un hash.
 * @param {string} motDePasse - Le mot de passe en clair.
 * @param {string} hash - Le hash stocké.
 * @returns {Promise<boolean>} - Vrai si correspondance, faux sinon.
 */
async function comparerMotDePasse(motDePasse, hash) {
  return await bcrypt.compare(motDePasse, hash);
}

/**
 * Génère un token JWT pour un utilisateur.
 * @param {object} utilisateur - L'objet utilisateur (sans mot de passe).
 * @returns {string} - Le token JWT.
 */
function genererToken(utilisateur) {
  const payload = {
    id: utilisateur._id,
    email: utilisateur.email,
    username: utilisateur.username,
    role: utilisateur.role,
    language: utilisateur.language
  };
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

/**
 * Vérifie un token JWT.
 * @param {string} token - Le token JWT.
 * @returns {object|null} - Le payload décodé ou null si invalide.
 */
function verifierToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (error) {
    return null;
  }
}

/**
 * Génère un code de réinitialisation aléatoire (6 chiffres).
 * @returns {string} - Le code généré.
 */
function genererCodeReinitialisation() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

module.exports = {
  hacherMotDePasse,
  comparerMotDePasse,
  genererToken,
  verifierToken,
  genererCodeReinitialisation
};
