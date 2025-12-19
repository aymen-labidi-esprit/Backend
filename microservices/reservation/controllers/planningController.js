const Planning = require("../models/planning");
const Reservation = require("../models/reservation");
const mongoose = require('mongoose');
const nodemailer = require('nodemailer');


// Fonction pour tester l'envoi d'email
async function testEmail(req, res) {
  try {
    const testEmail = "oueslatir760@gmail.com";
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASSWORD
      }
    });

    const mailOptions = {
      from: process.env.EMAIL_FROM,
      to: testEmail,
      subject: 'Test d\'envoi d\'email',
      text: 'Ceci est un email de test envoyé depuis votre API de réservation!'
    };

    await transporter.sendMail(mailOptions);
    console.log('Email de test envoyé avec succès!');
    
    res.status(200).json({
      success: true,
      message: "Email de test envoyé avec succès!"
    });

  } catch (error) {
    console.error('Erreur lors de l\'envoi de l\'email de test:', error);
    res.status(500).json({
      success: false,
      message: "Erreur lors de l'envoi de l'email",
      error: error.message
    });
  }
}

// Vérifier la disponibilité
// controllers/planningController.js
// Dans planningController.js
async function checkAvailability(planningId, startDate, endDate) {
  try {
    // Vérifier si l'ID est valide
    if (!mongoose.Types.ObjectId.isValid(planningId)) {
      throw new Error('ID de planning invalide');
    }

    const planning = await Planning.findById(planningId);
    if (!planning) {
      throw new Error('Planning non trouvé');
    }

    // Convertir les dates en objets Date si elles sont des chaînes
    const start = new Date(startDate);
    const end = new Date(endDate);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      throw new Error('Dates invalides');
    }

    // Vérifier les réservations existantes
    const overlappingReservations = await Reservation.countDocuments({
      planningId: new mongoose.Types.ObjectId(planningId),
      status: { $ne: 'cancelled' },
      $or: [
        { 
          startTime: { $lt: end }, 
          endTime: { $gt: start } 
        }
      ]
    });

    const availableScooters = planning.totalScooters - overlappingReservations;
    
    return {
      available: availableScooters > 0,
      availableScooters,
      totalScooters: planning.totalScooters
    };

  } catch (error) {
    console.error('Erreur dans checkAvailability:', error);
    throw error;
  }
}
// Créer un planning
// Dans la fonction add du planningController.js
const add = async (req, res) => {
  try {
    let { date, totalScooters, timeSlots } = req.body;

    // Vérifier le format de la date
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({
        success: false,
        message: "Format de date invalide. Utilisez le format YYYY-MM-DD (ex: 2025-12-01)"
      });
    }

    // Vérifier si un planning existe déjà pour cette date
    const existingPlanning = await Planning.findOne({ date });
    if (existingPlanning) {
      return res.status(400).json({
        success: false,
        message: "Un planning existe déjà pour cette date"
      });
    }

    // Créer le nouveau planning avec la date au format YYYY-MM-DD
    const planning = new Planning({
      date: date,  // Format: "2025-12-01"
      totalScooters,
      timeSlots,
      availableScooters: totalScooters
    });

    await planning.save();
    
    res.status(201).json({
      success: true,
      message: "Planning créé avec succès",
      data: planning
    });

  } catch (error) {
    console.error("Erreur lors de la création du planning:", error);
    res.status(500).json({
      success: false,
      message: "Erreur lors de la création du planning",
      error: error.message
    });
  }
};

// Obtenir les créneaux disponibles
async function getAvailableSlots(req, res) {
  try {
    const planningId = req.params.planningId;
    const { startDate, endDate } = req.query; // ou req.body si POST

    if (!mongoose.Types.ObjectId.isValid(planningId)) {
      return res.status(400).json({ 
        success: false,
        message: "ID de planning invalide" 
      });
    }

    const planning = await Planning.findById(planningId).populate('reservations');
    const availableSlots = [];

    for (const slot of planning.timeSlots) {
      const slotStart = new Date(startDate);
      const slotEnd = new Date(endDate);
      
      slotStart.setHours(slot.start.hour, slot.start.minute, 0, 0);
      slotEnd.setHours(slot.end.hour, slot.end.minute, 0, 0);

      const overlappingReservations = planning.reservations.filter(r => 
        r.status !== 'cancelled' &&
        r.startTime < slotEnd && 
        r.endTime > slotStart
      ).length;

      const available = planning.totalScooters - overlappingReservations;
      
      availableSlots.push({
        start: slot.start,
        end: slot.end,
        available,
        total: planning.totalScooters
      });
    }

    res.status(200).json({ availableSlots });

  } catch (error) {
    console.error("Erreur:", error);
    res.status(500).json({ 
      success: false,
      message: "Erreur serveur",
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
}

// Mettre à jour un planning
async function update(req, res) {
  try {
    const { id } = req.params;
    const { totalScooters, timeSlots } = req.body;

    const planning = await Planning.findById(id);
    if (!planning) {
      return res.status(404).json({ message: "Planning non trouvé" });
    }

    // Vérifier s'il y a des réservations existantes
    if (planning.reservations.length > 0) {
      return res.status(400).json({ 
        message: "Impossible de modifier un planning avec des réservations existantes" 
      });
    }

    // Mise à jour des champs
    planning.totalScooters = totalScooters;
    planning.timeSlots = timeSlots;

    await planning.save();

    res.status(200).json({ 
      message: "Planning mis à jour avec succès",
      planning 
    });

  } catch (error) {
    console.error("Erreur lors de la mise à jour du planning:", error);
    res.status(500).json({ 
      message: "Erreur lors de la mise à jour du planning",
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
}

// Supprimer un planning
async function deleteplanning(req, res) {
  try {
    const { id } = req.params;

    const planning = await Planning.findById(id);
    if (!planning) {
      return res.status(404).json({ message: "Planning non trouvé" });
    }

    // Vérifier s'il y a des réservations existantes
    if (planning.reservations.length > 0) {
      return res.status(400).json({ 
        message: "Impossible de supprimer un planning avec des réservations existantes" 
      });
    }

    await Planning.findByIdAndDelete(id);

    res.status(200).json({ 
      message: "Planning supprimé avec succès" 
    });

  } catch (error) {
    console.error("Erreur lors de la suppression du planning:", error);
    res.status(500).json({ 
      message: "Erreur lors de la suppression du planning",
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
}

// Afficher un planning
async function show(req, res) {
  try {
    const planning = await Planning.findById(req.params.id)
      .populate('reservations')

    if (!planning) {
      return res.status(404).json({ message: "Planning non trouvé" });
    }

    res.status(200).json(planning);

  } catch (error) {
    console.error("Erreur lors de la récupération du planning:", error);
    res.status(500).json({ 
      message: "Erreur lors de la récupération du planning",
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
}

// Lister tous les plannings
const list = async (req, res) => {
  try {
    const plannings = await Planning.find({}).sort({ date: 1 });
    res.status(200).json({
      success: true,
      data: plannings
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Erreur lors de la récupération des plannings",
      error: error.message
    });
  }
};

module.exports = {
  add,
  show,
  update,
  list,
  deleteplanning,
  checkAvailability,
  getAvailableSlots,
  testEmail
};