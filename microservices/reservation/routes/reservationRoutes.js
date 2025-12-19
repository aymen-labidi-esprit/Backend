const express = require("express");
const router = express.Router();
const reservationController = require("../controllers/reservationController");
const { validateReservation } = require("../middlewares/validatorReservation");
const { advancedSearch } = require("../controllers/searchController");
const { sortByPrice } = require("../controllers/reservationController");

/**
 * @swagger
 * tags:
 *   name: Reservation
 *   description: Gestion avancée des réservations
 */

/**
 * @swagger
 * /reservation/test-email:
 *   get:
 *     tags: [Reservation]
 *     summary: Tester l'envoi d'un email
 *     responses:
 *       200:
 *         description: Email envoyé avec succès
 */
router.get("/test-email", reservationController.testEmail);

/**
 * @swagger
 * /reservation:
 *   post:
 *     tags: [Reservation]
 *     summary: Créer une réservation
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               userId:
 *                 type: string
 *               scooterId:
 *                 type: string
 *               planningId:
 *                 type: string
 *               startTime:
 *                 type: string
 *                 format: date-time
 *               endTime:
 *                 type: string
 *                 format: date-time
 *     responses:
 *       201:
 *         description: Réservation créée
 */
router.post("/", validateReservation, reservationController.add);

/**
 * @swagger
 * /reservation/user/{userId}:
 *   get:
 *     tags: [Reservation]
 *     summary: Obtenir les réservations d'un utilisateur
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Liste des réservations de l'utilisateur
 */
router.get("/user/:userId", reservationController.getUserReservations);

/**
 * @swagger
 * /reservation/{id}:
 *   get:
 *     tags: [Reservation]
 *     summary: Obtenir les détails d'une réservation
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Réservation trouvée
 *       404:
 *         description: Réservation introuvable
 */
router.get("/:id", reservationController.getReservationDetails);

/**
 * @swagger
 * /reservation/{id}:
 *   put:
 *     tags: [Reservation]
 *     summary: Mettre à jour une réservation
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               startTime:
 *                 type: string
 *                 format: date-time
 *               endTime:
 *                 type: string
 *                 format: date-time
 *     responses:
 *       200:
 *         description: Réservation mise à jour
 */
router.put(
  "/:id",
  validateReservation,
  reservationController.updateReservation
);

/**
 * @swagger
 * /reservation/{id}/cancel:
 *   patch:
 *     tags: [Reservation]
 *     summary: Annuler une réservation
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Réservation annulée
 */
router.patch("/:id/cancel", reservationController.cancelReservation);

/**
 * @swagger
 * /reservation/{id}:
 *   delete:
 *     tags: [Reservation]
 *     summary: Supprimer une réservation
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Réservation supprimée
 */
router.delete("/:id", reservationController.deleteReservation);

/**
 * @swagger
 * /reservation/search/advanced:
 *   get:
 *     tags: [Reservation]
 *     summary: Recherche avancée (utilisateur, prix, scooter...)
 *     parameters:
 *       - in: query
 *         name: scooter
 *         schema:
 *           type: string
 *       - in: query
 *         name: user
 *         schema:
 *           type: string
 *       - in: query
 *         name: date
 *         schema:
 *           type: string
 *           format: date
 *     responses:
 *       200:
 *         description: Résultats de recherche avancée
 */
router.get("/search/advanced", advancedSearch);

/**
 * @swagger
 * /reservation/sort/price:
 *   get:
 *     tags: [Reservation]
 *     summary: Trier les réservations par prix
 *     responses:
 *       200:
 *         description: Liste triée par prix
 */
router.get("/sort/price", sortByPrice);
/**
 * @swagger
 * /reservation:
 *   get:
 *     tags: [Reservation]
 *     summary: Obtenir toutes les réservations
 *     responses:
 *       200:
 *         description: Liste de toutes les réservations récupérée avec succès
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       _id:
 *                         type: string
 *                       startTime:
 *                         type: string
 *                         format: date-time
 *                       endTime:
 *                         type: string
 *                         format: date-time
 */
router.get("/", reservationController.list);

module.exports = router;
