const Maintenance = require('../models/maintenance');
const Materiel = require('../models/materiel');


// ajouter une maintenance
async function add(req, res) {
  try {
    const newMaint = new Maintenance(req.body);
    await newMaint.save();

    // Métier avancé : gestion automatique du stock
    if (newMaint.materielId) {
      const materiel = await Materiel.findByIdAndUpdate(
        newMaint.materielId,
        { $inc: { quantite: -1 } },
        { new: true }
      );
      if (materiel && materiel.quantite <= 2) {
        console.log('⚠️ Stock critique pour le matériel :', materiel.nom);
      }
    }

    res.status(200).send('Maintenance added successfully');
  } catch (error) {
    res.status(500).send(error);
  }
}


// afficher toutes les maintenances
async function show(req, res) {
  try {
    const maintenances = await Maintenance.find().populate('materielId');
    res.send(maintenances);
  } catch (error) {
    res.status(500).send(error);
  }
}

// afficher une maintenance par id
async function showbyid(req, res) {
  try {
    const maint = await Maintenance.findById(req.params.id).populate('materielId');
    res.send(maint);
  } catch (error) {
    res.status(500).send(error);
  }
}

// mettre à jour une maintenance par id
async function update(req, res) {
  try {
    const maint = await Maintenance.findByIdAndUpdate(req.params.id, req.body);
    res.status(200).send(maint);
  } catch (err) {
    res.status(500).send(err);
  }
}

// supprimer une maintenance par id
async function remove(req, res) {
  try {
    await Maintenance.findByIdAndDelete(req.params.id);
    res.status(200).send('maintenance deleted');
  } catch (err) {
    res.status(500).send(err);
  }
}
// MÉTIER AVANCÉ : diagnostic automatique de panne (IA simplifiée)
async function diagnosticAutomatique(req, res) {
  try {
    const descriptionBrute = req.body.description || '';
    const description = descriptionBrute.toLowerCase();

    if (!descriptionBrute) {
      return res.status(400).send('La description de la panne est obligatoire.');
    }

    // 1) Détection de mots-clés pour deviner la pièce en panne
    const motsCles = [];

    // Batterie / alimentation
    if (
      description.includes('batterie') ||
      description.includes('battery') ||
      description.includes('charge') ||
      description.includes("ne s allume pas") ||
      description.includes("s'allume pas") ||
      description.includes("s allume pas")
    ) {
      motsCles.push('batterie');
    }

    // Freins
    if (
      description.includes('frein') ||
      description.includes('brake')
    ) {
      motsCles.push('frein');
    }

    // Roue / pneu / vibrations
    if (
      description.includes('roue') ||
      description.includes('pneu') ||
      description.includes('vibre') ||
      description.includes('vibration')
    ) {
      motsCles.push('roue');
    }

    // Moteur / accélération
    if (
      description.includes('moteur') ||
      description.includes("n'avance pas") ||
      description.includes("avance pas") ||
      description.includes("accélère pas") ||
      description.includes("accelere pas")
    ) {
      motsCles.push('moteur');
    }

    // Guidon / direction
    if (
      description.includes('guidon') ||
      description.includes('direction')
    ) {
      motsCles.push('guidon');
    }

    // 2) Si aucun mot-clé trouvé → réponse générique
    if (motsCles.length === 0) {
      const materiels = await Materiel.find().limit(3);
      return res.send({
        confiance: 'faible',
        message: "Aucune panne précise détectée, suggestions génériques.",
        descriptionAnalysee: descriptionBrute,
        suggestions: materiels
      });
    }

    // 3) Recherche des matériels liés à ces mots-clés (sur le champ 'nom')
    const conditions = motsCles.map((mot) => ({
      nom: { $regex: mot, $options: 'i' } // ex: nom = 'Batterie 36V'
    }));

    const materielsTrouves = await Materiel.find({ $or: conditions });

    if (!materielsTrouves.length) {
      return res.send({
        confiance: 'moyenne',
        message: "Type de pièce suspecté mais aucune pièce correspondante trouvée en stock.",
        descriptionAnalysee: descriptionBrute,
        motsClesDetectes: motsCles,
        suggestions: []
      });
    }

    // 4) Réponse avec diagnostic simplifié
    res.send({
      confiance: 'élevée',
      descriptionAnalysee: descriptionBrute,
      motsClesDetectes: motsCles,
      suggestions: materielsTrouves
    });
  } catch (error) {
    res.status(500).send(error);
  }
}

// 🔹 MÉTIER AVANCÉ : maintenances critiques non traitées depuis X heures
async function alertesCritiques(req, res) {
  try {
    // nombre d'heures passé en query param, ex: ?heures=2
    const heures = Number(req.query.heures) || 2; // valeur par défaut : 2h

    // on calcule la date limite : maintenant - X heures
    const limite = new Date(Date.now() - heures * 60 * 60 * 1000);

    // on cherche les maintenances :
    // - de priorité "critique"
    // - encore en "en_attente"
    // - créées avant la date limite
    const maintenances = await Maintenance.find({
      niveauPriorite: 'critique',
      statut: 'en_attente',
      dateCreation: { $lt: limite }
    }).populate('materielId'); // pour avoir les infos de la pièce liée

    res.send(maintenances);
  } catch (error) {
    res.status(500).send(error);
  }
}
// MÉTIER AVANCÉ : export des maintenances au format CSV
async function exportMaintenancesCsv(req, res) {
  try {
    // On récupère toutes les maintenances avec les infos du matériel lié
    const maintenances = await Maintenance.find().populate('materielId');

    // 1) Définir les en-têtes de colonnes
    const headers = [
      'id',
      'materielNom',
      'trottinetteId',
      'niveauPriorite',
      'statut',
      'dateCreation',
      'dateFin',
      'technicien'
    ];

    // 2) Construire les lignes CSV
    const lignes = maintenances.map((m) => {
      const id = m._id?.toString() || '';
      const materielNom = m.materielId ? m.materielId.nom : '';
      const trottinetteId = m.trottinetteId?.toString() || '';
      const niveauPriorite = m.niveauPriorite || '';
      const statut = m.statut || '';
      const dateCreation = m.dateCreation ? m.dateCreation.toISOString() : '';
      const dateFin = m.dateFin ? m.dateFin.toISOString() : '';
      const technicien = m.technicien || '';

      // On utilise ; comme séparateur (plus simple pour Excel)
      return [
        id,
        materielNom,
        trottinetteId,
        niveauPriorite,
        statut,
        dateCreation,
        dateFin,
        technicien
      ]
        .map((val) => `"${String(val).replace(/"/g, '""')}"`) // sécuriser les guillemets
        .join(';');
    });

    // 3) Assembler le CSV final
    const csv = [
      headers.join(';'), // première ligne : en-têtes
      ...lignes          // puis toutes les lignes de données
    ].join('\n');

    // 4) Envoyer la réponse comme fichier téléchargeable
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="maintenances.csv"');
    res.status(200).send(csv);
  } catch (error) {
    console.error(error);
    res.status(500).send(error);
  }
}
// MÉTIER AVANCÉ : statistiques globales sur les maintenances
async function statsMaintenance(req, res) {
  try {
    const total = await Maintenance.countDocuments();
    const en_attente = await Maintenance.countDocuments({ statut: 'en_attente' });
    const en_cours = await Maintenance.countDocuments({ statut: 'en_cours' });
    const repare = await Maintenance.countDocuments({ statut: 'repare' });

    const critiques = await Maintenance.countDocuments({ niveauPriorite: 'critique' });
    const normales = await Maintenance.countDocuments({ niveauPriorite: 'normal' });

    res.send({
      total,
      parStatut: {
        en_attente,
        en_cours,
        repare
      },
      parPriorite: {
        critiques,
        normales
      }
    });
  } catch (error) {
    res.status(500).send(error);
  }
}
// MÉTIER AVANCÉ : durée moyenne de réparation (en heures et minutes)
async function dureeMoyenneReparation(req, res) {
  try {
    const result = await Maintenance.aggregate([
      {
        $match: {
          statut: 'repare',
          dateFin: { $ne: null }
        }
      },
      {
        $project: {
          diffMs: { $subtract: ['$dateFin', '$dateCreation'] } // durée en ms
        }
      },
      {
        $group: {
          _id: null,
          moyenneMs: { $avg: '$diffMs' }
        }
      }
    ]);

    if (result.length === 0) {
      return res.send({ message: "Pas assez de données (aucune maintenance 'repare')." });
    }

    const moyenneMs = result[0].moyenneMs;
    const moyenneHeures = moyenneMs / (1000 * 60 * 60);
    const moyenneMinutes = moyenneMs / (1000 * 60);

    res.send({
      moyenneMs,
      moyenneHeures,
      moyenneMinutes
    });
  } catch (error) {
    res.status(500).send(error);
  }
}
// MÉTIER AVANCÉ : top 5 des matériels les plus utilisés en maintenance
async function topMaterielsUtilises(req, res) {
  try {
    // 1) On regroupe par materielId et on compte combien de fois il apparaît
    const stats = await Maintenance.aggregate([
      {
        $group: {
          _id: '$materielId',
          nbMaintenances: { $sum: 1 }
        }
      },
      { $sort: { nbMaintenances: -1 } },
      { $limit: 5 }
    ]);

    // 2) Pour chaque materielId, on récupère le document du materiel
    const result = [];
    for (const item of stats) {
      const materiel = await Materiel.findById(item._id);
      if (materiel) {
        result.push({
          materiel,
          nbMaintenances: item.nbMaintenances
        });
      }
    }

    res.send(result);
  } catch (error) {
    res.status(500).send(error);
  }
}
// MÉTIER AVANCÉ : calcul du coût d'une maintenance
async function calculCoutMaintenance(req, res) {
  try {
    const id = req.params.id;

    // 1) Récupérer la maintenance avec le matériel lié
    const maint = await Maintenance.findById(id).populate('materielId');

    if (!maint) {
      return res.status(404).send('Maintenance non trouvée');
    }

    // 2) Prix de la pièce (si lié à un matériel)
    const prixPiece = maint.materielId && maint.materielId.prix
      ? maint.materielId.prix
      : 0;

    // 3) Calcul de la durée en heures (dateFin - dateCreation)
    let dureeHeures = 1; // valeur minimale si pas de dateFin

    if (maint.dateCreation && maint.dateFin) {
      const diffMs = maint.dateFin - maint.dateCreation;
      if (diffMs > 0) {
        dureeHeures = diffMs / (1000 * 60 * 60); // ms → heures
        if (dureeHeures < 1) {
          dureeHeures = 1; // au moins 1h facturée
        }
      }
    }

    // 4) Taux horaire et coefficient selon la priorité
    const TAUX_HORAIRE = 30; // 30 unités / heure (ex: 30 DT/h)
    const coefPriorite = maint.niveauPriorite === 'critique' ? 1.5 : 1;

    const coutMainDoeuvre = dureeHeures * TAUX_HORAIRE * coefPriorite;
    const coutTotal = prixPiece + coutMainDoeuvre;

    // 5) Retourner un résumé détaillé
    res.send({
      maintenanceId: maint._id,
      description: maint.description,
      niveauPriorite: maint.niveauPriorite,
      statut: maint.statut,
      materiel: maint.materielId
        ? {
            id: maint.materielId._id,
            nom: maint.materielId.nom,
            prix: maint.materielId.prix
          }
        : null,
      dureeHeures,
      tauxHoraire: TAUX_HORAIRE,
      coefficientPriorite: coefPriorite,
      coutPiece: prixPiece,
      coutMainDoeuvre,
      coutTotal
    });
  } catch (error) {
    console.error(error);
    res.status(500).send(error);
  }
}





module.exports = {
  add,
  show,
  showbyid,
  update,
  remove,
  alertesCritiques,
  diagnosticAutomatique,
  exportMaintenancesCsv,
  statsMaintenance,
  dureeMoyenneReparation,
  topMaterielsUtilises,
  calculCoutMaintenance                            

};
