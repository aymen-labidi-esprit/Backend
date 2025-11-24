const jwt = require('jsonwebtoken');
const User = require('../models/user');
const { JWT_SECRET } = require('../utils/securite');

const tokensInvalides = new Set();

function extraireToken(req) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return null;
  }
  return authHeader.split(' ')[1];
}

async function verifierToken(req, res, next) {
  try {
    const token = extraireToken(req);
    if (!token) {
      return res.status(401).send({ message: 'Jeton manquant' });
    }

    if (tokensInvalides.has(token)) {
      return res.status(401).send({ message: 'Jeton expiré ou déconnecté' });
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    const utilisateur = await User.findById(decoded.id);

    if (!utilisateur) {
      return res.status(404).send({ message: 'Utilisateur introuvable' });
    }

    req.utilisateur = utilisateur;
    req.tokenActif = token;

    return next();
  } catch (error) {
    return res.status(401).send({ message: 'Jeton invalide' });
  }
}

function verifierAdmin(req, res, next) {
  if (req.utilisateur?.role !== 'admin') {
    return res.status(403).send({ message: 'Accès administrateur requis' });
  }
  return next();
}

function ajouterTokenInvalide(token) {
  if (token) {
    tokensInvalides.add(token);
  }
}

module.exports = {
  verifierToken,
  verifierAdmin,
  ajouterTokenInvalide
};
