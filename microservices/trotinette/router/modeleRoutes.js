// router/modeleRoutes.js

const express = require('express');
const router = express.Router();

const {
  createModele,
  getAllModeles,
  getModeleById,
  updateModele,
  deleteModele,
  getProblematicModeles, // métier "modèles problématiques"
} = require('../controller/modeleController');

const { validateModele } = require('../middl/validate');

/**
 * @swagger
 * tags:
 *   - name: Modeles
 *     description: Gestion des modèles de trottinettes
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     TrottinetteModele:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *           description: Identifiant MongoDB
 *           example: 6924c6e8853e62bdd2583678
 *         name:
 *           type: string
 *           description: Nom du modèle de trottinette
 *           example: Xiaomi Essential
 *         maxSpeedKmH:
 *           type: number
 *           description: Vitesse maximale en km/h
 *           example: 20
 *         autonomyKm:
 *           type: number
 *           description: Autonomie en kilomètres
 *           example: 20
 *         minBatteryForUse:
 *           type: number
 *           description: Batterie minimale pour pouvoir être utilisée
 *           example: 15
 *         recommendedZone:
 *           type: string
 *           description: Zone recommandée pour ce modèle
 *           example: Quartiers résidentiels
 *       required:
 *         - name
 *         - maxSpeedKmH
 *         - autonomyKm
 *         - minBatteryForUse
 */

// --------- Métier : modèles problématiques ---------

/**
 * @swagger
 * /modeles/problematic:
 *   get:
 *     summary: Lister les modèles problématiques
 *     description: Modèles dont le taux de trottinettes en panne est élevé ou la batterie moyenne est faible.
 *     tags: [Modeles]
 *     responses:
 *       200:
 *         description: Liste de modèles problématiques avec statistiques
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   modele:
 *                     $ref: '#/components/schemas/TrottinetteModele'
 *                   brokenRate:
 *                     type: number
 *                     description: Pourcentage de trottinettes en panne pour ce modèle
 *                     example: 40
 *                   avgBattery:
 *                     type: number
 *                     description: Batterie moyenne des trottinettes de ce modèle
 *                     example: 25
 */
router.get('/problematic', getProblematicModeles);

// --------- CRUD Modeles ---------

/**
 * @swagger
 * /modeles:
 *   post:
 *     summary: Créer un modèle de trottinette
 *     tags: [Modeles]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/TrottinetteModele'
 *     responses:
 *       201:
 *         description: Modèle créé
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/TrottinetteModele'
 *       400:
 *         description: Données invalides
 */
router.post('/', validateModele, createModele);

/**
 * @swagger
 * /modeles:
 *   get:
 *     summary: Lister tous les modèles de trottinettes
 *     tags: [Modeles]
 *     responses:
 *       200:
 *         description: Liste de modèles
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/TrottinetteModele'
 */
router.get('/', getAllModeles);

/**
 * @swagger
 * /modeles/{id}:
 *   get:
 *     summary: Récupérer un modèle par son id
 *     tags: [Modeles]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Identifiant du modèle
 *     responses:
 *       200:
 *         description: Modèle trouvé
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/TrottinetteModele'
 *       400:
 *         description: Id invalide
 *       404:
 *         description: Modèle non trouvé
 */
router.get('/:id', getModeleById);

/**
 * @swagger
 * /modeles/{id}:
 *   put:
 *     summary: Mettre à jour un modèle de trottinette
 *     tags: [Modeles]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Identifiant du modèle
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/TrottinetteModele'
 *     responses:
 *       200:
 *         description: Modèle mis à jour
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/TrottinetteModele'
 *       400:
 *         description: Id ou données invalides
 *       404:
 *         description: Modèle non trouvé
 */
router.put('/:id', validateModele, updateModele);

/**
 * @swagger
 * /modeles/{id}:
 *   delete:
 *     summary: Supprimer un modèle de trottinette
 *     tags: [Modeles]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Identifiant du modèle
 *     responses:
 *       200:
 *         description: Modèle supprimé
 *       400:
 *         description: Id invalide
 *       404:
 *         description: Modèle non trouvé
 */
router.delete('/:id', deleteModele);

module.exports = router;
