const express = require('express');
const router = express.Router();
const maintenanceController = require('../controller/maintenanceController');
const validateMaintenance = require('../middl/validateMaintenance');

// CRUD
router.post('/addmaintenance', validateMaintenance.validate, maintenanceController.add);
router.get('/show', maintenanceController.show);
router.get('/showbyid/:id', maintenanceController.showbyid);
router.put('/update/:id', maintenanceController.update);
router.delete('/delete/:id', maintenanceController.remove);
// MÉTIERS AVANCÉS
router.get('/alertes/critique', maintenanceController.alertesCritiques);
router.post('/diagnostic', maintenanceController.diagnosticAutomatique);
router.get('/export/csv', maintenanceController.exportMaintenancesCsv);
router.get('/stats/globales', maintenanceController.statsMaintenance);
router.get('/stats/duree-moyenne', maintenanceController.dureeMoyenneReparation);
router.get('/stats/top-materiels', maintenanceController.topMaterielsUtilises);
// MÉTIER AVANCÉ : calcul du coût d'une maintenance
router.get('/cout/:id', maintenanceController.calculCoutMaintenance);
module.exports = router;