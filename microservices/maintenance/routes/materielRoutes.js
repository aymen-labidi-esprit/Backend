const express = require('express');
const router = express.Router();
const materielController = require('../controller/materielController');
const validateMateriel = require('../middl/validateMateriel');

// CRUD
router.post('/addmateriel', validateMateriel.validate, materielController.add);
router.get('/show', materielController.show);
router.get('/showbyid/:id', materielController.showbyid);
router.put('/update/:id', materielController.update);
router.delete('/delete/:id', materielController.remove);

// MÉTIER : stock critique
router.get('/stock/critique', materielController.stockCritique);

// MÉTIER AVANCÉ : export CSV des matériels
router.get('/export/csv', materielController.exportMaterielsCsv);

// MÉTIER 3 : historique des maintenances pour un matériel
router.get('/:id/maintenances', materielController.maintenancesForMateriel);

module.exports = router;

