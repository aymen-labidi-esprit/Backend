const { verifierToken } = require('../utils/securite');

// In-memory blacklist for invalidated tokens
const tokenBlacklist = new Set();

/**
 * Middleware d'authentification.
 * Vérifie le token JWT et attache l'utilisateur à la requête.
 */
const auth = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      statusCode: 401,
      message: 'Authentification requise'
    });
  }

  const token = authHeader.split(' ')[1];

  if (tokenBlacklist.has(token)) {
    return res.status(401).json({
      statusCode: 401,
      message: 'Token invalide (déconnecté)'
    });
  }

  const decoded = verifierToken(token);

  if (!decoded) {
    return res.status(401).json({
      statusCode: 401,
      message: 'Token invalide ou expiré'
    });
  }

  req.utilisateur = decoded;
  req.token = token; // Store token for logout
  next();
};

/**
 * Middleware pour exiger un rôle spécifique.
 * @param {string} role - Le rôle requis (ex: 'admin').
 */
const exigerRole = (role) => {
  return (req, res, next) => {
    if (!req.utilisateur) {
      return res.status(401).json({
        statusCode: 401,
        message: 'Authentification requise'
      });
    }

    if (req.utilisateur.role !== role) {
      return res.status(403).json({
        statusCode: 403,
        message: 'Accès refusé'
      });
    }

    next();
  };
};

module.exports = {
  auth,
  exigerRole,
  tokenBlacklist
};
