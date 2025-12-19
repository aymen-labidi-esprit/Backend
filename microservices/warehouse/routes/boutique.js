const express = require('express');
const router = express.Router();
const boutiqueController = require('../controllers/boutique.controller');
const validator = require('../middl/validator'); 


router.post('/', validator.validateBoutique, boutiqueController.createBoutique);
router.get('/', boutiqueController.getAllBoutiques);
router.get('/:id', boutiqueController.getBoutiqueById);
router.put('/:id', boutiqueController.updateBoutique);
router.delete('/:id', boutiqueController.deleteBoutique);


router.post('/:id/auto-associate', boutiqueController.autoAssociateNearest);
router.post('/:id/transfer-stock', boutiqueController.transferStock);
router.get('/:id/ai-predict', boutiqueController.predictStockWithAI); 
router.get('/:id/emergency-stock', boutiqueController.findEmergencyStock);

module.exports = router;