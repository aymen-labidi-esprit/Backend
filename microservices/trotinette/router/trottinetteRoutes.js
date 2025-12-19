// router/trottinetteRoutes.js

const express = require('express');
const router = express.Router();

const {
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
  getLowBatteryTrottinettes,
} = require('../controller/trottinetteController');

const { validateTrottinette } = require('../middl/validate');

/**
 * @swagger
 * tags:
 *   - name: Trottinettes
 *     description: Gestion des trottinettes
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     Trottinette:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *           description: "Identifiant MongoDB"
 *           example: "6924cdf7853e62bdd25836b0"
 *         code:
 *           type: string
 *           description: "Code unique de la trottinette, par exemple XE-003"
 *           example: "XE-003"
 *         qrCode:
 *           type: string
 *           description: "Valeur logique du QR code, par exemple XE-003-QR"
 *           example: "XE-003-QR"
 *         qrCodeImageUrl:
 *           type: string
 *           description: "URL de l'image PNG du QR code"
 *           example: "/public/qrcodes/6924cdf7853e62bdd25836b0.png"
 *         modeleId:
 *           type: string
 *           description: "Id du modele de trottinette"
 *           example: "6924c6e8853e62bdd2583678"
 *         status:
 *           type: string
 *           enum: [DISPO, EN_RIDE, EN_PANNE, HORS_SERVICE]
 *           description: "Statut actuel de la trottinette"
 *           example: "DISPO"
 *         batteryLevel:
 *           type: number
 *           description: "Batterie en pourcentage (0-100)"
 *           example: 80
 *         zone:
 *           type: string
 *           description: "Zone geographique actuelle"
 *           example: "Centre-ville"
 *         lastUpdateAt:
 *           type: string
 *           format: date-time
 *           description: "Derniere mise a jour"
 *       required:
 *         - code
 *         - modeleId
 *         - batteryLevel
 *         - zone
 */

// --------- Routes metier ---------

/**
 * @swagger
 * /trottinettes/available:
 *   get:
 *     summary: Lister les trottinettes utilisables
 *     description: "Retourne les trottinettes en statut DISPO dont la batterie est suffisante par rapport au modele."
 *     tags: [Trottinettes]
 *     parameters:
 *       - in: query
 *         name: modeleId
 *         schema:
 *           type: string
 *         description: "Filtrer par identifiant de modele"
 *       - in: query
 *         name: zone
 *         schema:
 *           type: string
 *         description: "Filtrer par zone"
 *     responses:
 *       200:
 *         description: "Liste de trottinettes disponibles"
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: "#/components/schemas/Trottinette"
 */
router.get('/available', getAvailableTrottinettes);

/**
 * @swagger
 * /trottinettes/low-battery:
 *   get:
 *     summary: Lister les trottinettes a recharger bientot
 *     description: "Retourne les trottinettes dont la batterie est proche ou en dessous du minimum requis pour le modele."
 *     tags: [Trottinettes]
 *     parameters:
 *       - in: query
 *         name: margin
 *         schema:
 *           type: integer
 *           default: 5
 *         description: "Marge en pourcentage au-dessus de minBatteryForUse pour considerer qu une trottinette est a surveiller."
 *     responses:
 *       200:
 *         description: "Liste des trottinettes a recharger bientot"
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: "#/components/schemas/Trottinette"
 */
router.get('/low-battery', getLowBatteryTrottinettes);

/**
 * @swagger
 * /trottinettes/by-qr/{qrCode}:
 *   get:
 *     summary: "Retrouver une trottinette a partir de la valeur de son QR code"
 *     tags: [Trottinettes]
 *     parameters:
 *       - in: path
 *         name: qrCode
 *         required: true
 *         schema:
 *           type: string
 *         description: "Valeur logique du QR code, par exemple XE-003-QR"
 *     responses:
 *       200:
 *         description: "Trottinette trouvee"
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/Trottinette"
 *       404:
 *         description: "Trottinette introuvable pour ce QR code"
 */
router.get('/by-qr/:qrCode', getTrottinetteByQr);

/**
 * @swagger
 * /trottinettes/by-qr/{qrCode}/check-eligibility:
 *   get:
 *     summary: "Verifier l eligibilite d une trottinette a partir de son QR code"
 *     description: "Apres un scan de QR code, verifie si la trottinette est eligibile pour demarrer un trajet et renvoie les raisons si ce n est pas le cas."
 *     tags: [Trottinettes]
 *     parameters:
 *       - in: path
 *         name: qrCode
 *         required: true
 *         schema:
 *           type: string
 *         description: "Valeur logique du QR code, par exemple XE-003-QR"
 *     responses:
 *       200:
 *         description: "Resultat d eligibilite"
 *       404:
 *         description: "Trottinette introuvable pour ce QR code"
 */
router.get('/by-qr/:qrCode/check-eligibility', checkTrottinetteEligibilityByQr);

/**
 * @swagger
 * /trottinettes/{id}/health-score:
 *   get:
 *     summary: "Calculer le score de sante d une trottinette"
 *     tags: [Trottinettes]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: "Identifiant de la trottinette"
 *     responses:
 *       200:
 *         description: "Score de sante de la trottinette"
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 trottinetteId:
 *                   type: string
 *                 healthScore:
 *                   type: number
 *                 details:
 *                   type: object
 *       400:
 *         description: "Id invalide"
 *       404:
 *         description: "Trottinette non trouvee"
 */
router.get('/:id/health-score', getTrottinetteHealthScore);

/**
 * @swagger
 * /trottinettes/{id}/qr-code:
 *   patch:
 *     summary: "Associer ou modifier un QR code et generer l image PNG"
 *     tags: [Trottinettes]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: "Identifiant de la trottinette"
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               qrCode:
 *                 type: string
 *                 example: "XE-003-QR"
 *     responses:
 *       200:
 *         description: "Trottinette mise a jour avec qrCodeImageUrl"
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/Trottinette"
 *       400:
 *         description: "Id invalide ou qrCode deja utilise"
 *       404:
 *         description: "Trottinette non trouvee"
 */
router.patch('/:id/qr-code', updateTrottinetteQrCode);

// --------- Routes CRUD ---------

/**
 * @swagger
 * /trottinettes:
 *   post:
 *     summary: "Creer une trottinette"
 *     tags: [Trottinettes]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/Trottinette"
 *     responses:
 *       201:
 *         description: "Trottinette creee"
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/Trottinette"
 *       400:
 *         description: "Erreur de validation"
 */
router.post('/', validateTrottinette, createTrottinette);

/**
 * @swagger
 * /trottinettes:
 *   get:
 *     summary: "Lister toutes les trottinettes"
 *     tags: [Trottinettes]
 *     parameters:
 *       - in: query
 *         name: modeleId
 *         schema:
 *           type: string
 *         description: "Filtrer par identifiant de modele"
 *       - in: query
 *         name: zone
 *         schema:
 *           type: string
 *         description: "Filtrer par zone"
 *     responses:
 *       200:
 *         description: "Liste de trottinettes"
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: "#/components/schemas/Trottinette"
 */
router.get('/', getAllTrottinettes);

/**
 * @swagger
 * /trottinettes/{id}:
 *   get:
 *     summary: "Recuperer une trottinette par son id"
 *     tags: [Trottinettes]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: "Identifiant de la trottinette"
 *     responses:
 *       200:
 *         description: "Trottinette trouvee"
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/Trottinette"
 *       400:
 *         description: "Id invalide"
 *       404:
 *         description: "Trottinette non trouvee"
 */
router.get('/:id', getTrottinetteById);

/**
 * @swagger
 * /trottinettes/{id}:
 *   put:
 *     summary: "Mettre a jour une trottinette"
 *     tags: [Trottinettes]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: "Identifiant de la trottinette"
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/Trottinette"
 *     responses:
 *       200:
 *         description: "Trottinette mise a jour"
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/Trottinette"
 *       400:
 *         description: "Id invalide ou erreur de validation"
 *       404:
 *         description: "Trottinette non trouvee"
 */
router.put('/:id', validateTrottinette, updateTrottinette);

/**
 * @swagger
 * /trottinettes/{id}:
 *   delete:
 *     summary: "Supprimer une trottinette"
 *     tags: [Trottinettes]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: "Identifiant de la trottinette"
 *     responses:
 *       200:
 *         description: "Trottinette supprimee"
 *       400:
 *         description: "Id invalide"
 *       404:
 *         description: "Trottinette non trouvee"
 */
router.delete('/:id', deleteTrottinette);

module.exports = router;
