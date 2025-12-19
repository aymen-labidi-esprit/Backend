// middl/validate.js

// Validation pour les trottinettes
function validateTrottinette(req, res, next) {
  // 1) Sécurité : vérifier que req.body existe
  if (!req.body || typeof req.body !== 'object') {
    return res
      .status(400)
      .json({ error: 'Corps JSON manquant. Envoie un body au format JSON.' });
  }

  // 2) On peut maintenant destructurer sans casser
  const { code, modeleId, batteryLevel, zone, status } = req.body;

  const errors = [];

  // code obligatoire
  if (!code || typeof code !== 'string') {
    errors.push('code est obligatoire et doit être une chaîne de caractères');
  }

  // modeleId obligatoire
  if (!modeleId || typeof modeleId !== 'string') {
    errors.push('modeleId est obligatoire et doit être une chaîne de caractères');
  }

  // batteryLevel obligatoire et numérique
  if (typeof batteryLevel !== 'number') {
    errors.push('batteryLevel est obligatoire et doit être un nombre');
  }

  // zone obligatoire
  if (!zone || typeof zone !== 'string') {
    errors.push('zone est obligatoire et doit être une chaîne de caractères');
  }

  // status optionnel mais si présent, doit être dans la liste
  const allowedStatus = ['DISPO', 'EN_RIDE', 'EN_PANNE', 'HORS_SERVICE'];
  if (status && !allowedStatus.includes(status)) {
    errors.push(
      `status invalide. Valeurs possibles : ${allowedStatus.join(', ')}`
    );
  }

  // Si erreurs → 400
  if (errors.length > 0) {
    return res.status(400).json({ errors });
  }

  // Sinon on passe au contrôleur
  next();
}

// Validation pour les modèles de trottinette
function validateModele(req, res, next) {
  if (!req.body || typeof req.body !== 'object') {
    return res
      .status(400)
      .json({ error: 'Corps JSON manquant. Envoie un body au format JSON.' });
  }

  const { name, maxSpeedKmH, autonomyKm, minBatteryForUse, recommendedZone } =
    req.body;

  const errors = [];

  if (!name || typeof name !== 'string') {
    errors.push('name est obligatoire et doit être une chaîne de caractères');
  }

  if (typeof maxSpeedKmH !== 'number') {
    errors.push('maxSpeedKmH est obligatoire et doit être un nombre');
  }

  if (typeof autonomyKm !== 'number') {
    errors.push('autonomyKm est obligatoire et doit être un nombre');
  }

  if (typeof minBatteryForUse !== 'number') {
    errors.push('minBatteryForUse est obligatoire et doit être un nombre');
  }

  if (recommendedZone && typeof recommendedZone !== 'string') {
    errors.push('recommendedZone doit être une chaîne de caractères');
  }

  if (errors.length > 0) {
    return res.status(400).json({ errors });
  }

  next();
}

module.exports = {
  validateTrottinette,
  validateModele,
};
