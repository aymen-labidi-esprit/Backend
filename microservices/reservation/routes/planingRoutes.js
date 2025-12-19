const express = require("express");
const router = express.Router();
const planningController = require("../controllers/planningController");
const { validateAddPlanning } = require("../middlewares/validatorPlanning");

/**
 * @swagger
 * /planning:
 *   get:
 *     tags: [Planning]
 *     summary: Récupérer tous les plannings
 *     responses:
 *       200:
 *         description: Liste des plannings récupérée avec succès
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Planning'
 */
router.get("/", planningController.list);

/**
 * @swagger
 * tags:
 *   name: Planning
 *   description: Gestion des plannings
 */

/**
 * @swagger
 * /planning:
 *   post:
 *     tags: [Planning]
 *     summary: Créer un planning
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               scooterId:
 *                 type: string
 *               date:
 *                 type: string
 *                 format: date
 *               timeSlots:
 *                 type: array
 *                 items:
 *                   type: object
 *     responses:
 *       201:
 *         description: Planning créé
 */
router.post("/", validateAddPlanning, planningController.add);

/**
 * @swagger
 * /planning/{id}:
 *   get:
 *     tags: [Planning]
 *     summary: Afficher un planning spécifique
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Planning trouvé
 *       404:
 *         description: Planning introuvable
 */
router.get("/:id", planningController.show);

/**
 * @swagger
 * /planning/{id}:
 *   put:
 *     tags: [Planning]
 *     summary: Mettre à jour un planning
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Planning mis à jour
 */
router.put("/:id", validateAddPlanning, planningController.update);

/**
 * @swagger
 * /planning/{id}:
 *   delete:
 *     tags: [Planning]
 *     summary: Supprimer un planning
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Planning supprimé
 */
router.delete("/:id", planningController.deleteplanning);

/**
 * @swagger
 * /planning/{planningId}/available-slots:
 *   get:
 *     tags: [Planning]
 *     summary: Obtenir les créneaux disponibles
 *     parameters:
 *       - in: path
 *         name: planningId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Créneaux disponibles
 */
router.get(
  "/:planningId/available-slots",
  planningController.getAvailableSlots
);

/**
 * @swagger
 * /planning/{id}/availability:
 *   get:
 *     tags: [Planning]
 *     summary: Vérifier la disponibilité d'un créneau
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: start
 *         schema:
 *           type: string
 *         required: true
 *       - in: query
 *         name: end
 *         schema:
 *           type: string
 *         required: true
 *     responses:
 *       200:
 *         description: Disponibilité trouvée
 *       400:
 *         description: Paramètres manquants
 */
router.get("/:id/availability", async (req, res) => {
  try {
    const { id } = req.params;
    const { start, end } = req.query;

    if (!start || !end) {
      return res.status(400).json({
        success: false,
        message: "Les paramètres 'start' et 'end' sont requis",
      });
    }

    const availability = await planningController.checkAvailability(
      id,
      start,
      end
    );

    res.json(availability);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || "Erreur lors de la vérification",
    });
  }
});

module.exports = router;
