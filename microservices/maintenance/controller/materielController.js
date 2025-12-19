const Materiel = require('../models/materiel');
const Maintenance = require('../models/maintenance');
// ajouter un matériel
async function add(req, res) {
  try {
    const newMateriel = new Materiel(req.body);
    await newMateriel.save();
    res.status(200).send('Materiel added successfully');
  } catch (error) {
    res.status(500).send(error);
  }
}

// afficher tous les matériels
async function show(req, res) {
  try {
    const materiels = await Materiel.find();
    res.send(materiels);
  } catch (error) {
    res.status(500).send(error);
  }
}

// afficher un matériel par id
async function showbyid(req, res) {
  try {
    const materiel = await Materiel.findById(req.params.id);
    res.send(materiel);
  } catch (error) {
    res.status(500).send(error);
  }
}

// mettre à jour un matériel par id
async function update(req, res) {
  try {
    const materiel = await Materiel.findByIdAndUpdate(req.params.id, req.body);
    res.status(200).send(materiel);
  } catch (err) {
    res.status(500).send(err);
  }
}

// supprimer un matériel par id
async function remove(req, res) {
  try {
    await Materiel.findByIdAndDelete(req.params.id);
    res.status(200).send('materiel deleted');
  } catch (err) {
    res.status(500).send(err);
  }
}
// 🔹 MÉTIER 1 : liste des matériels en stock critique (quantite <= 2)
async function stockCritique(req, res) {
  try {
    const materiels = await Materiel.find({ quantite: { $lte: 2 } });
    res.send(materiels);
  } catch (error) {
    res.status(500).send(error);
  }
}
// 🔹 MÉTIER 2 : historique des maintenances pour un matériel donné
async function maintenancesForMateriel(req, res) {
  try {
    const maintenances = await Maintenance.find({ materielId: req.params.id });
    res.send(maintenances);
  } catch (error) {
    res.status(500).send(error);
  }
}
// MÉTIER AVANCÉ : export des matériels au format CSV
async function exportMaterielsCsv(req, res) {
  try {
    const materiels = await Materiel.find();

    // 1) En-têtes de colonnes
    const headers = [
      'id',
      'nom',
      'type',
      'etat',
      'quantite',
      'dateAjout',
      'prix'
    ];

    // 2) Construire les lignes CSV
    const lignes = materiels.map((m) => {
      const id = m._id?.toString() || '';
      const nom = m.nom || '';
      const type = m.type || '';
      const etat = m.etat || '';
      const quantite = m.quantite ?? '';
      const dateAjout = m.dateAjout ? m.dateAjout.toISOString() : '';
      const prix = m.prix ?? '';

      return [
        id,
        nom,
        type,
        etat,
        quantite,
        dateAjout,
        prix
      ]
        .map((val) => `"${String(val).replace(/"/g, '""')}"`)
        .join(';'); // séparateur ;
    });

    // 3) Assembler le CSV
    const csv = [
      headers.join(';'),
      ...lignes
    ].join('\n');

    // 4) Envoyer le CSV comme fichier
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="materiels.csv"');
    res.status(200).send(csv);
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
  stockCritique,
  maintenancesForMateriel,
  exportMaterielsCsv    
};
