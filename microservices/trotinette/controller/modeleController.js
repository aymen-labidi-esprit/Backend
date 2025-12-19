// controller/modeleController.js

const mongoose = require('mongoose');
const TrottinetteModele = require('../models/trottinetteModele');
const Trottinette = require('../models/trottinette');

// MÉTIER : détecter les modèles problématiques
// GET /modeles/problematic
async function getProblematicModeles(req, res) {
  try {
    const modeles = await TrottinetteModele.find();
    const result = [];

    for (const modele of modeles) {
      const trotts = await Trottinette.find({ modeleId: modele._id });

      if (trotts.length === 0) {
        continue;
      }

      const total = trotts.length;
      const brokenCount = trotts.filter(
        (t) => t.status === 'EN_PANNE'
      ).length;
      const brokenRate = brokenCount / total;

      const avgBattery =
        trotts.reduce((sum, t) => sum + (t.batteryLevel || 0), 0) / total;

      let isProblematic = false;
      const reasons = [];

      if (brokenRate > 0.3) {
        isProblematic = true;
        reasons.push('Trop de trottinettes en panne');
      }

      if (avgBattery < 30) {
        isProblematic = true;
        reasons.push('Batterie moyenne faible');
      }

      if (isProblematic) {
        result.push({
          modeleId: modele._id,
          modeleName: modele.name,
          brokenRate,
          avgBattery,
          reason: reasons.join(' et '),
        });
      }
    }

    return res.json(result);
  } catch (err) {
    console.error('Erreur /modeles/problematic', err);
    return res.status(500).json({ error: 'Erreur serveur' });
  }
}

// CRUD MODELES

// POST /modeles
async function createModele(req, res) {
  try {
    const modele = new TrottinetteModele(req.body);
    const saved = await modele.save();
    return res.status(201).json(saved);
  } catch (err) {
    console.error('Erreur POST /modeles', err);
    return res.status(500).json({ error: 'Erreur serveur' });
  }
}

// GET /modeles
async function getAllModeles(req, res) {
  try {
    const modeles = await TrottinetteModele.find();
    return res.json(modeles);
  } catch (err) {
    console.error('Erreur GET /modeles', err);
    return res.status(500).json({ error: 'Erreur serveur' });
  }
}

// GET /modeles/:id
async function getModeleById(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Id invalide' });
    }

    const modele = await TrottinetteModele.findById(id);
    if (!modele) {
      return res.status(404).json({ error: 'Modèle non trouvé' });
    }

    return res.json(modele);
  } catch (err) {
    console.error('Erreur GET /modeles/:id', err);
    return res.status(500).json({ error: 'Erreur serveur' });
  }
}

// PUT /modeles/:id
async function updateModele(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Id invalide' });
    }

    const updated = await TrottinetteModele.findByIdAndUpdate(id, req.body, {
      new: true,
      runValidators: true,
    });

    if (!updated) {
      return res.status(404).json({ error: 'Modèle non trouvé' });
    }

    return res.json(updated);
  } catch (err) {
    console.error('Erreur PUT /modeles/:id', err);
    return res.status(500).json({ error: 'Erreur serveur' });
  }
}

// DELETE /modeles/:id
async function deleteModele(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Id invalide' });
    }

    const deleted = await TrottinetteModele.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ error: 'Modèle non trouvé' });
    }

    return res.json({ message: 'Modèle supprimé' });
  } catch (err) {
    console.error('Erreur DELETE /modeles/:id', err);
    return res.status(500).json({ error: 'Erreur serveur' });
  }
}

module.exports = {
  getProblematicModeles,
  createModele,
  getAllModeles,
  getModeleById,
  updateModele,
  deleteModele,
};
