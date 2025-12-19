// controllers/statsController.js
const Reservation = require('../models/reservation');
const Planning = require('../models/planning');

// Statistiques globales
async function getGeneralStats(req, res) {
  try {
    const today = new Date();
    const lastMonth = new Date(today.getFullYear(), today.getMonth() - 1, today.getDate());

    const [
      totalReservations,
      activeReservations,
      cancelledReservations,
      monthlyRevenue,
      averageReservationValue
    ] = await Promise.all([
      // Nombre total de réservations
      Reservation.countDocuments(),
      
      // Réservations actives (non annulées)
      Reservation.countDocuments({ 
        status: { $ne: 'cancelled' },
        endTime: { $gt: new Date() }
      }),
      
      // Réservations annulées
      Reservation.countDocuments({ status: 'cancelled' }),
      
      // Chiffre d'affaires du mois
      Reservation.aggregate([
        {
          $match: {
            createdAt: { $gte: lastMonth },
            status: { $ne: 'cancelled' }
          }
        },
        {
          $group: {
            _id: null,
            total: { $sum: "$price" }
          }
        }
      ]),
      
      // Valeur moyenne des réservations
      Reservation.aggregate([
        {
          $group: {
            _id: null,
            avg: { $avg: "$price" }
          }
        }
      ])
    ]);

    res.status(200).json({
      success: true,
      data: {
        totalReservations,
        activeReservations,
        cancelledReservations,
        monthlyRevenue: monthlyRevenue[0]?.total || 0,
        averageReservationValue: averageReservationValue[0]?.avg || 0
      }
    });

  } catch (error) {
    console.error('Erreur lors de la récupération des statistiques:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur serveur lors de la récupération des statistiques'
    });
  }
}

// Statistiques par période
async function getTimeBasedStats(req, res) {
  try {
    const { period = 'day', startDate, endDate } = req.query;
    
    let groupFormat;
    switch(period) {
      case 'hour': 
        groupFormat = { hour: { $hour: "$createdAt" } };
        break;
      case 'week':
        groupFormat = { week: { $week: "$createdAt" } };
        break;
      case 'month':
        groupFormat = { month: { $month: "$createdAt" } };
        break;
      case 'year':
        groupFormat = { year: { $year: "$createdAt" } };
        break;
      default: // day
        groupFormat = { 
          year: { $year: "$createdAt" },
          month: { $month: "$createdAt" },
          day: { $dayOfMonth: "$createdAt" }
        };
    }

    const matchStage = {};
    if (startDate || endDate) {
      matchStage.createdAt = {};
      if (startDate) matchStage.createdAt.$gte = new Date(startDate);
      if (endDate) matchStage.createdAt.$lte = new Date(endDate);
    }

    const stats = await Reservation.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: groupFormat,
          count: { $sum: 1 },
          totalRevenue: { $sum: "$price" },
          averagePrice: { $avg: "$price" }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    res.status(200).json({
      success: true,
      data: stats
    });

  } catch (error) {
    console.error('Erreur lors de la récupération des statistiques temporelles:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur serveur lors de la récupération des statistiques temporelles'
    });
  }
}



module.exports = {
  getGeneralStats,
  getTimeBasedStats
};