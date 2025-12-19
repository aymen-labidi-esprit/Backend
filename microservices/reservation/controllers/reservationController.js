const Reservation = require("../models/reservation");
const Planning = require("../models/planning");
const { checkAvailability } = require("./planningController");
const nodemailer = require('nodemailer');

// Fonction pour envoyer un email de confirmation
async function sendConfirmationEmail(email, { startTime, endTime, price }) {
  try {
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASSWORD
      }
    });

    const mailOptions = {
      from: process.env.EMAIL_FROM,
      to: email,
      subject: 'Confirmation de réservation',
      text: `Votre réservation a été confirmée !\n\n` +
        `Début: ${new Date(startTime).toLocaleString()}\n` +
        `Fin: ${new Date(endTime).toLocaleString()}\n` +
        `Prix: ${price} €\n\n` +
        'Merci pour votre réservation !'
    };

    await transporter.sendMail(mailOptions);
    console.log('Email de confirmation envoyé avec succès à', email);
  } catch (error) {
    console.error('Erreur lors de l\'envoi de l\'email de confirmation:', error);
  }
}

// Fonction pour tester l'envoi d'email
async function testEmail(req, res) {
  try {
    // Vérifier si les variables d'environnement sont définies
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASSWORD) {
      throw new Error('Les identifiants email ne sont pas configurés. Vérifiez vos variables d\'environnement.');
    }
    // Vérifier si les dates sont valides
    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Format de date invalide"
      });
    }

    // Vérifier la disponibilité
    const availability = await checkAvailability(planningId, startDate, endDate);

    if (!availability.available) {
      return res.status(400).json({
        success: false,
        message: `Désolé, il ne reste que ${availability.availableScooters} scooter(s) disponible(s) pour ce créneau`
      });
    }

    // Créer la réservation
    const reservation = new Reservation({
      planningId,
      scooterId,
      startTime: startDate,
      endTime: endDate,
      distance,
      price,
      status: 'confirmed'
    });

    await reservation.save();

    // Mettre à jour le planning
    planning.reservations = planning.reservations || [];
    planning.reservations.push(reservation._id);

    if (planning.availableScooters > 0) {
      planning.availableScooters -= 1;
    }

    await planning.save();

    // Envoyer un email de confirmation
    await sendConfirmationEmail("oueslatir760@gmail.com", {
      startTime: startDate,
      endTime: endDate,
      price
    });

    res.status(201).json({
      success: true,
      message: "Réservation créée avec succès",
      data: reservation
    });

  } catch (error) {
    console.error("Erreur lors de la création de la réservation:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Erreur lors de la création de la réservation"
    });
  }
}

// Obtenir les réservations d'un utilisateur
// Obtenir les réservations d'un utilisateur
// Obtenir les réservations d'un utilisateur
async function getUserReservations(req, res) {
  try {
    const { userId } = req.params;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "L'ID utilisateur est requis"
      });
    }

    console.log('Recherche des réservations pour userId:', userId);

    // Supprimez le populate pour scooterId
    const reservations = await Reservation.find({ userId })
      .populate('planningId', 'date timeSlots')
      // .populate('scooterId', 'name model')  // Commenté car le modèle n'existe pas
      .sort({ startTime: 1 });

    console.log('Réservations trouvées:', reservations);

    res.status(200).json({
      success: true,
      count: reservations.length,
      data: reservations
    });
  } catch (error) {
    console.error('Erreur lors de la récupération des réservations:', error);
    res.status(500).json({
      success: false,
      message: "Erreur lors de la récupération des réservations",
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
}

// Annuler une réservation
async function cancelReservation(req, res) {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const reservation = await Reservation.findOne({ _id: id, userId });
    if (!reservation) {
      return res.status(404).json({ message: "Réservation non trouvée" });
    }

    // Vérifier si la réservation peut être annulée (par exemple, pas déjà annulée)
    if (reservation.status === 'cancelled') {
      return res.status(400).json({ message: "La réservation est déjà annulée" });
    }

    // Vérifier si la réservation peut encore être annulée (par exemple, pas trop proche de l'heure de début)
    const now = new Date();
    const minCancellationTime = new Date(reservation.startTime);
    minCancellationTime.setHours(minCancellationTime.getHours() - 2); // 2 heures avant

    if (now > minCancellationTime) {
      return res.status(400).json({
        message: "Impossible d'annuler moins de 2 heures avant le début de la réservation"
      });
    }

    // Mettre à jour le statut de la réservation
    reservation.status = 'cancelled';
    await reservation.save();

    // Retirer la référence de la réservation du planning
    await Planning.findByIdAndUpdate(reservation.planningId, {
      $pull: { reservations: reservation._id }
    });

    res.status(200).json({
      message: "Réservation annulée avec succès",
      reservation
    });

  } catch (error) {
    console.error("Erreur lors de l'annulation de la réservation:", error);
    res.status(500).json({
      message: "Erreur lors de l'annulation de la réservation",
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
}

// Obtenir les détails d'une réservation
async function getReservationDetails(req, res) {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: "L'ID de la réservation est requis"
      });
    }

    const reservation = await Reservation.findById(id)
      .populate('planningId')
      // .populate('scooterId') // Removed: not in schema
      .populate('userId');

    if (!reservation) {
      return res.status(404).json({
        success: false,
        message: "Réservation non trouvée"
      });
    }

    res.status(200).json({
      success: true,
      data: reservation
    });

  } catch (error) {
    console.error('Erreur lors de la récupération des détails de la réservation:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur serveur',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
}

// Mettre à jour une réservation
async function updateReservation(req, res) {
  try {
    const { id } = req.params;
    const { startTime, endTime, status, planningId, scooterId } = req.body;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: "L'ID de la réservation est requis"
      });
    }

    // Récupérer la réservation existante
    const reservation = await Reservation.findById(id);
    if (!reservation) {
      return res.status(404).json({
        success: false,
        message: "Réservation non trouvée"
      });
    }

    // Mettre à jour les champs
    if (startTime) reservation.startTime = startTime;
    if (endTime) reservation.endTime = endTime;
    if (status) reservation.status = status;
    if (planningId) reservation.planningId = planningId;
    // if (scooterId) reservation.scooterId = scooterId; // Removed: not in schema

    // Valider manuellement les dates
    if (reservation.startTime && reservation.endTime) {
      if (new Date(reservation.endTime) <= new Date(reservation.startTime)) {
        return res.status(400).json({
          success: false,
          message: "La date de fin doit être postérieure à la date de début"
        });
      }
    }

    // Sauvegarder les modifications
    await reservation.save();

    // Recharger la réservation avec les données mises à jour
    const updatedReservation = await Reservation.findById(id)
      .populate('planningId', 'date timeSlots');

    res.status(200).json({
      success: true,
      message: "Réservation mise à jour avec succès",
      data: updatedReservation
    });
  } catch (error) {
    console.error('Erreur lors de la mise à jour de la réservation:', error);
    res.status(500).json({
      success: false,
      message: "Erreur lors de la mise à jour de la réservation",
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
}

// Supprimer une réservation (uniquement pour les administrateurs)
// Supprimer une réservation (uniquement pour les administrateurs)
async function deleteReservation(req, res) {
  try {
    const { id } = req.params;

    const reservation = await Reservation.findById(id);
    if (!reservation) {
      return res.status(404).json({ message: "Réservation non trouvée" });
    }

    // Mettre à jour le statut plutôt que de supprimer
    reservation.status = 'cancelled';
    await reservation.save();

    // Mettre à jour le compteur de disponibilité
    const planning = await Planning.findById(reservation.planningId);
    if (planning) {
      planning.availableScooters = Math.min(
        planning.availableScooters + 1,
        planning.totalScooters
      );
      await planning.save();
    }

    res.status(200).json({
      message: "Réservation annulée avec succès",
      id: reservation._id
    });

  } catch (error) {
    console.error('Erreur lors de la suppression de la réservation:', error);
    res.status(500).json({
      message: 'Erreur lors de la suppression de la réservation',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
}

// Fonction de test d'email
async function testEmail(req, res) {
  try {
    await sendConfirmationEmail('test@example.com', {
      startTime: new Date(),
      endTime: new Date(Date.now() + 3600000), // 1 hour later
      price: 15.99
    });
    res.status(200).json({ success: true, message: 'Email de test envoyé avec succès' });
  } catch (error) {
    console.error('Erreur lors de l\'envoi de l\'email de test:', error);
    res.status(500).json({ success: false, message: 'Erreur lors de l\'envoi de l\'email de test' });
  }
}

// Fonction pour créer une réservation
// Fonction pour créer une réservation
async function add(req, res) {
  try {
    const { planningId, scooterId, startTime, endTime, distance, price } = req.body;

    // Vérifier la disponibilité
    const availability = await checkAvailability(
      planningId,
      new Date(startTime),
      new Date(endTime)
    );

    if (!availability.available) {
      return res.status(400).json({
        success: false,
        message: `Désolé, il ne reste que ${availability.availableScooters} scooter(s) disponible(s) pour ce créneau`
      });
    }

    // Créer la réservation
    const reservation = new Reservation({
      planningId,
      scooterId,
      startTime,
      endTime,
      distance,
      price,
      status: 'confirmed'
    });

    await reservation.save();

    // Mettre à jour le planning
    const planning = await Planning.findById(planningId);
    if (planning) {
      planning.availableScooters = Math.max(0, planning.availableScooters - 1);
      planning.reservations = planning.reservations || [];
      planning.reservations.push(reservation._id);
      await planning.save();
    }

    // Envoyer un email de confirmation
    await sendConfirmationEmail("oueslatir760@gmail.com", {
      startTime,
      endTime,
      price
    });

    res.status(201).json({
      success: true,
      message: "Réservation créée avec succès",
      data: reservation
    });

  } catch (error) {
    console.error("Erreur lors de la création de la réservation:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Erreur lors de la création de la réservation"
    });
  }
}
// Dans controllers/reservationController.js

// Tri des réservations par prix
async function sortByPrice(req, res) {
  try {
    const { order = 'asc' } = req.query; // 'asc' ou 'desc'

    const sortOrder = order.toLowerCase() === 'desc' ? -1 : 1;

    const reservations = await Reservation.find({})
      .sort({ price: sortOrder })
      .populate('planningId', 'date timeSlots');

    res.status(200).json({
      success: true,
      count: reservations.length,
      data: reservations
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Erreur lors du tri par prix',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
}
const list = async (req, res) => {
  try {
    const reservations = await Reservation.find({})
      .populate('planningId')
      .sort({ startTime: 1 });

    res.status(200).json({
      success: true,
      data: reservations
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Erreur lors de la récupération des réservations",
      error: error.message
    });
  }
};

module.exports = {
  add,
  list,
  getUserReservations,
  cancelReservation,
  getReservationDetails,
  updateReservation,
  deleteReservation,
  testEmail,
  sortByPrice
};