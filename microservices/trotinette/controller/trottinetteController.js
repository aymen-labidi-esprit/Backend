// controller/trottinetteController.js

// On importe mongoose pour interagir avec MongoDB (modèles, requêtes, etc.)
const mongoose = require('mongoose');
// path permet de construire des chemins de fichiers indépendants du système (Windows/Linux)
const path = require('path');
// qrcode est une librairie qui permet de générer des images QR code
const QRCode = require('qrcode');
// On importe le modèle Mongoose de la collection "trottinettes"
const Trottinette = require('../models/trottinette');
// On importe le modèle Mongoose de la collection "trottinettes modèles"
const TrottinetteModele = require('../models/trottinetteModele');

// --------- Helper : calcul du score de santé ---------
// Fonction utilitaire qui calcule un "score de santé" pour une trottinette
// en fonction de sa batterie, son statut et l'autonomie du modèle associé
function computeHealthScore(trottinette, modele) {
  // On part du niveau de batterie comme base du score (0 à 100)
  // Si batteryLevel n'est pas un nombre, on met 0
  let score =
    typeof trottinette.batteryLevel === 'number'
      ? trottinette.batteryLevel
      : 0;

  // Libellé textuel pour la batterie (ex: "excellente", "faible", etc.)
  let batteryLabel = 'inconnue';

  // On détermine un libellé en fonction du pourcentage de batterie
  if (score >= 80) batteryLabel = 'excellente';
  else if (score >= 50) batteryLabel = 'OK';
  else if (score >= 30) batteryLabel = 'faible';
  else batteryLabel = 'très faible';

  // Impact du statut sur le score
  if (trottinette.status === 'EN_PANNE') {
    // Si trottinette en panne, on retire 40 points
    score -= 40;
  } else if (trottinette.status === 'HORS_SERVICE') {
    // Si hors service, score forcé à 0
    score = 0;
  } else if (trottinette.status === 'EN_RIDE') {
    // Si actuellement en ride, on retire 10 points
    score -= 10;
  } else if (trottinette.status === 'DISPO') {
    // Si disponible, on ajoute 5 points
    score += 5;
  }

  // Impact de l'autonomie du modèle
  let modeleLabel = 'autonomie moyenne';
  if (typeof modele.autonomyKm === 'number') {
    // Si le modèle a une grande autonomie, on booste un peu le score
    if (modele.autonomyKm >= 40) {
      score += 5;
      modeleLabel = 'bonne autonomie';
    // Si le modèle a une faible autonomie, on diminue
    } else if (modele.autonomyKm <= 20) {
      score -= 5;
      modeleLabel = 'faible autonomie';
    }
  }

  // On s'assure que le score reste entre 0 et 100
  if (score < 0) score = 0;
  if (score > 100) score = 100;

  // On retourne un objet avec :
  // - healthScore : le score numérique
  // - details : des infos textuelles explicatives
  return {
    healthScore: Math.round(score),
    details: {
      battery: batteryLabel,
      status: trottinette.status,
      modele: modeleLabel,
    },
  };
}

// --------- Helper : calcul d'éligibilité ---------
// Cette fonction décide si une trottinette est "éligible" pour commencer un trajet
// en fonction de : statut, batterie, zone vs modèle
function evaluateEligibility(trottinette, modele) {
  // reasons = raisons BLOQUANTES (rendent la trottinette non éligible)
  const reasons = [];
  // warnings = avertissements (non bloquants)
  const warnings = [];

  // Si aucun modèle n'est associé, on considère que ce n'est pas éligible
  if (!modele) {
    reasons.push('Modèle associé introuvable');
    return { eligible: false, reasons, warnings };
  }

  // Vérification du statut : on veut qu'il soit DISPO
  if (trottinette.status !== 'DISPO') {
    // Si ce n'est pas DISPO, on ajoute une raison bloquante
    reasons.push(`Statut non disponible (status = ${trottinette.status})`);
  }

  // Vérification de la batterie minimale
  if (typeof modele.minBatteryForUse === 'number') {
    // Si la batterie actuelle est en dessous du minimum exigé par le modèle
    if (trottinette.batteryLevel < modele.minBatteryForUse) {
      reasons.push(
        `Batterie insuffisante : ${trottinette.batteryLevel}% < min ${modele.minBatteryForUse}%`
      );
    }
  }

  // Vérification de la zone : ici ce n'est pas bloquant, juste un warning
  if (
    typeof modele.recommendedZone === 'string' &&
    modele.recommendedZone && // si une zone recommandée est définie
    trottinette.zone !== modele.recommendedZone // zone différente
  ) {
    warnings.push(
      `Zone actuelle "${trottinette.zone}" différente de la zone recommandée "${modele.recommendedZone}"`
    );
  }

  // Si aucune raison bloquante, alors la trottinette est éligible
  const eligible = reasons.length === 0;

  // On retourne un objet avec le booléen + les listes de raisons / warnings
  return { eligible, reasons, warnings };
}

// --------- MÉTIERS AVANCÉS ---------

// 1) Lister les trottinettes utilisables
// GET /trottinettes/available?modeleId=...&zone=...
async function getAvailableTrottinettes(req, res) {
  try {
    // On récupère éventuellement les filtres modeleId et zone depuis l'URL (query string)
    const { modeleId, zone } = req.query;

    // On part d'un filtre qui impose le statut DISPO
    const filter = { status: 'DISPO' };
    // Si un modeleId est fourni, on l'ajoute au filtre
    if (modeleId) {
      filter.modeleId = modeleId;
    }
    // Si une zone est fournie, on l'ajoute au filtre
    if (zone) {
      filter.zone = zone;
    }

    // On récupère les trottinettes qui matchent le filtre et on "populate" le modèle associé
    const trottinettes = await Trottinette.find(filter).populate('modeleId');

    // On garde seulement celles dont la batterie >= minBatteryForUse du modèle
    const disponibles = trottinettes.filter((t) => {
      const modele = t.modeleId;
      // Si pas de modèle ou pas de minBatteryForUse défini, on ne la considère pas utilisable
      if (!modele || typeof modele.minBatteryForUse !== 'number') {
        return false;
      }
      // On vérifie que batteryLevel >= minBatteryForUse
      return t.batteryLevel >= modele.minBatteryForUse;
    });

    // On renvoie la liste filtrée en JSON
    return res.json(disponibles);
  } catch (err) {
    // En cas d'erreur, on logge côté serveur
    console.error('Erreur GET /trottinettes/available', err);
    // et on renvoie un statut 500 au client
    return res.status(500).json({ error: 'Erreur serveur' });
  }
}

// 2) Trouver une trottinette via son QR code
// GET /trottinettes/by-qr/:qrCode
async function getTrottinetteByQr(req, res) {
  try {
    // On récupère la valeur du paramètre :qrCode dans l'URL
    const { qrCode } = req.params;

    // On cherche une trottinette qui a ce qrCode en base
    const trottinette = await Trottinette.findOne({ qrCode }).populate(
      'modeleId' // on enrichit avec le modèle
    );

    // Si rien trouvé, on renvoie 404
    if (!trottinette) {
      return res
        .status(404)
        .json({ error: 'Trottinette introuvable pour ce QR code' });
    }

    // Sinon on renvoie la trottinette en JSON
    return res.json(trottinette);
  } catch (err) {
    console.error('Erreur GET /trottinettes/by-qr/:qrCode', err);
    return res.status(500).json({ error: 'Erreur serveur' });
  }
}

// 2bis) Vérifier l'éligibilité via QR code (un seul appel API)
// GET /trottinettes/by-qr/:qrCode/check-eligibility
async function checkTrottinetteEligibilityByQr(req, res) {
  try {
    // On récupère la valeur du QR code scannée (paramètre d'URL)
    const { qrCode } = req.params;

    // On retrouve la trottinette qui a ce qrCode
    const trottinette = await Trottinette.findOne({ qrCode }).populate(
      'modeleId'
    );

    // Si aucune trottinette ne possède ce QR code → 404
    if (!trottinette) {
      return res
        .status(404)
        .json({ error: 'Trottinette introuvable pour ce QR code' });
    }

    // On récupère le modèle associé (grâce au populate)
    const modele = trottinette.modeleId;

    // On applique la logique d'éligibilité
    const { eligible, reasons, warnings } = evaluateEligibility(
      trottinette,
      modele
    );

    // On renvoie un objet complet avec :
    // - le qrCode d'origine
    // - l'id de la trottinette
    // - le résultat d'éligibilité
    // - la trottinette + modèle pour info
    return res.json({
      fromQrCode: qrCode,
      trottinetteId: trottinette._id,
      eligible,
      reasons,
      warnings,
      trottinette,
      modele,
    });
  } catch (err) {
    console.error(
      'Erreur GET /trottinettes/by-qr/:qrCode/check-eligibility',
      err
    );
    return res.status(500).json({ error: 'Erreur serveur' });
  }
}

// 3) Score de santé
// GET /trottinettes/:id/health-score
async function getTrottinetteHealthScore(req, res) {
  try {
    // On récupère l'id dans les paramètres d'URL
    const { id } = req.params;

    // On vérifie que l'id est un ObjectId MongoDB valide
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Id invalide' });
    }

    // On récupère la trottinette par son id
    const trottinette = await Trottinette.findById(id);
    if (!trottinette) {
      return res.status(404).json({ error: 'Trottinette non trouvée' });
    }

    // On récupère le modèle associé à la trottinette
    const modele = await TrottinetteModele.findById(trottinette.modeleId);
    if (!modele) {
      return res.status(404).json({ error: 'Modèle associé non trouvé' });
    }

    // On calcule le score de santé avec la fonction helper
    const { healthScore, details } = computeHealthScore(trottinette, modele);

    // On renvoie les infos au client
    return res.json({
      trottinetteId: trottinette._id,
      healthScore,
      details,
    });
  } catch (err) {
    console.error('Erreur GET /trottinettes/:id/health-score', err);
    return res.status(500).json({ error: 'Erreur serveur' });
  }
}

// 4) Associer / changer un QR code + générer une image PNG lisible
// PATCH /trottinettes/:id/qr-code
async function updateTrottinetteQrCode(req, res) {
  try {
    // On récupère l'id de la trottinette à mettre à jour
    const { id } = req.params;
    // On récupère la valeur du qrCode envoyée dans le body JSON
    const { qrCode } = req.body;

    // On vérifie que le qrCode est bien fourni
    if (!qrCode) {
      return res.status(400).json({ error: 'qrCode est obligatoire' });
    }

    // On vérifie que l'id est un ObjectId valide
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Id invalide' });
    }

    // Vérifier si ce QR code est déjà utilisé par une autre trottinette
    const existing = await Trottinette.findOne({ qrCode });
    if (existing && existing._id.toString() !== id) {
      return res.status(400).json({
        error: 'Ce QR code est déjà utilisé par une autre trottinette',
      });
    }

    // Récupérer la trottinette + son modèle lié
    const trottinette = await Trottinette.findById(id).populate('modeleId');
    if (!trottinette) {
      return res.status(404).json({ error: 'Trottinette non trouvée' });
    }

    const modele = trottinette.modeleId;

    // On calcule l'éligibilité actuelle de cette trottinette
    const { eligible, reasons, warnings } = evaluateEligibility(
      trottinette,
      modele
    );

    // On transforme le booléen en texte OUI/NON pour le QR
    const eligibleText = eligible ? 'OUI' : 'NON';

    // ✅ TEXTE lisible encodé dans le QR
    // C'est ce texte que ton téléphone affichera lorsqu'on scanne
    let qrText = `Code: ${trottinette.code}\nQR: ${qrCode}\nÉligible: ${eligibleText}`;

    // Si la trottinette n'est pas éligible, on ajoute les raisons bloquantes
    if (!eligible && reasons.length > 0) {
      qrText += `\nRaisons: ${reasons.join(' ; ')}`;
    }

    // S'il y a des warnings, on les ajoute aussi
    if (warnings.length > 0) {
      qrText += `\nWarnings: ${warnings.join(' ; ')}`;
    }

    // Nom du fichier image à générer pour ce QR code (basé sur l'id de la trottinette)
    const fileName = `${trottinette._id}.png`;
    // Chemin complet vers le fichier PNG dans le dossier public/qrcodes
    const filePath = path.join(__dirname, '..', 'public', 'qrcodes', fileName);

    // On encode qrText dans l'image PNG (génération du QR code visuel)
    await QRCode.toFile(filePath, qrText);

    // On met à jour les champs de la trottinette en base
    trottinette.qrCode = qrCode;
    // On garde l'URL relative pour pouvoir accéder au PNG depuis le navigateur
    trottinette.qrCodeImageUrl = `/public/qrcodes/${fileName}`;
    // On met à jour la date de dernière modification
    trottinette.lastUpdateAt = new Date();

    // On sauvegarde en base
    const saved = await trottinette.save();

    // On renvoie la trottinette mise à jour
    return res.json(saved);
  } catch (err) {
    console.error('Erreur PATCH /trottinettes/:id/qr-code', err);
    return res.status(500).json({ error: 'Erreur serveur' });
  }
}
// 5) Lister les trottinettes à recharger bientôt
// GET /trottinettes/low-battery?margin=5
// margin = marge en % au-dessus du minBatteryForUse (par défaut 5)
async function getLowBatteryTrottinettes(req, res) {
  try {
    // marge optionnelle dans l'URL, ex: /trottinettes/low-battery?margin=10
    const margin = parseInt(req.query.margin || '5', 10);

    // On récupère toutes les trottinettes avec leur modèle
    const trottinettes = await Trottinette.find().populate('modeleId');

    // On garde celles dont la batterie est proche ou en dessous du minimum
    const aSurveiller = trottinettes.filter((t) => {
      const modele = t.modeleId;
      if (!modele || typeof modele.minBatteryForUse !== 'number') {
        return false;
      }

      // Ex: minBatteryForUse = 20, margin = 5  → seuil = 25
      const seuil = modele.minBatteryForUse + margin;

      return t.batteryLevel < seuil;
    });

    return res.json(aSurveiller);
  } catch (err) {
    console.error('Erreur GET /trottinettes/low-battery', err);
    return res.status(500).json({ error: 'Erreur serveur' });
  }
}


// --------- CRUD TROTTINETTES ---------

// POST /trottinettes
// Créer une nouvelle trottinette
async function createTrottinette(req, res) {
  try {
    // On récupère le modeleId envoyé dans le body
    const { modeleId } = req.body;

    // On vérifie que le modèle existe
    const modele = await TrottinetteModele.findById(modeleId);
    if (!modele) {
      return res.status(404).json({ error: 'Modèle introuvable' });
    }

    // On crée une nouvelle instance de Trottinette à partir du body
    const trottinette = new Trottinette({
      ...req.body,
      lastUpdateAt: new Date(), // on initialise lastUpdateAt à maintenant
    });

    // On enregistre dans MongoDB
    const saved = await trottinette.save();
    // On renvoie 201 (créé) avec l'objet créé
    return res.status(201).json(saved);
  } catch (err) {
    console.error('Erreur POST /trottinettes', err);
    return res.status(500).json({ error: 'Erreur serveur' });
  }
}

// GET /trottinettes
// Récupérer la liste de toutes les trottinettes (avec filtres optionnels)
async function getAllTrottinettes(req, res) {
  try {
    // Récupération des filtres optionnels
    const { modeleId, zone } = req.query;
    // Objet filtre pour Mongoose
    const filter = {};

    // Si modeleId présent, on filtre dessus
    if (modeleId) {
      filter.modeleId = modeleId;
    }
    // Si zone présente, on filtre sur la zone
    if (zone) {
      filter.zone = zone;
    }

    // On récupère les trottinettes filtrées et on populate le modèle associé
    const trottinettes = await Trottinette.find(filter).populate('modeleId');
    // On renvoie la liste en JSON
    return res.json(trottinettes);
  } catch (err) {
    console.error('Erreur GET /trottinettes', err);
    return res.status(500).json({ error: 'Erreur serveur' });
  }
}

// GET /trottinettes/:id
// Récupérer une trottinette par son id
async function getTrottinetteById(req, res) {
  try {
    // On récupère l'id depuis l'URL
    const { id } = req.params;

    // Vérification de la validité de l'id
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Id invalide' });
    }

    // On cherche la trottinette par id et on ajoute le modèle
    const trottinette = await Trottinette.findById(id).populate('modeleId');

    // Si pas trouvée, on renvoie 404
    if (!trottinette) {
      return res.status(404).json({ error: 'Trottinette non trouvée' });
    }

    // Sinon on renvoie la trottinette
    return res.json(trottinette);
  } catch (err) {
    console.error('Erreur GET /trottinettes/:id', err);
    return res.status(500).json({ error: 'Erreur serveur' });
  }
}

// PUT /trottinettes/:id
// Mettre à jour complètement une trottinette
async function updateTrottinette(req, res) {
  try {
    // On récupère l'id depuis l'URL
    const { id } = req.params;

    // Vérifier la validité de l'id
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Id invalide' });
    }

    // On met à jour la trottinette avec les nouvelles données du body
    const updated = await Trottinette.findByIdAndUpdate(
      id,
      {
        ...req.body,
        lastUpdateAt: new Date(), // on met à jour la date de modification
      },
      {
        new: true,           // pour retourner le document mis à jour
        runValidators: true, // pour faire appliquer les validations Mongoose
      }
    );

    // Si aucune trottinette n'a cet id
    if (!updated) {
      return res.status(404).json({ error: 'Trottinette non trouvée' });
    }

    // On renvoie la trottinette modifiée
    return res.json(updated);
  } catch (err) {
    console.error('Erreur PUT /trottinettes/:id', err);
    return res.status(500).json({ error: 'Erreur serveur' });
  }
}

// DELETE /trottinettes/:id
// Supprimer une trottinette
async function deleteTrottinette(req, res) {
  try {
    // On récupère l'id à supprimer
    const { id } = req.params;

    // Vérification de la validité de l'id
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Id invalide' });
    }

    // On supprime la trottinette
    const deleted = await Trottinette.findByIdAndDelete(id);

    // Si rien n'a été supprimé, c'est qu'elle n'existait pas
    if (!deleted) {
      return res.status(404).json({ error: 'Trottinette non trouvée' });
    }

    // On renvoie un message de succès
    return res.json({ message: 'Trottinette supprimée' });
  } catch (err) {
    console.error('Erreur DELETE /trottinettes/:id', err);
    return res.status(500).json({ error: 'Erreur serveur' });
  }
}

// On exporte toutes les fonctions pour pouvoir les utiliser dans le router
module.exports = {
  getAvailableTrottinettes,
  getTrottinetteByQr,
  checkTrottinetteEligibilityByQr,
  getTrottinetteHealthScore,
  updateTrottinetteQrCode,
  createTrottinette,
  getAllTrottinettes,
  getTrottinetteById,
  updateTrottinette,
  deleteTrottinette,
  getLowBatteryTrottinettes
};
