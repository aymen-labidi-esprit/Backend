const Reservation = require('../models/reservation');
const Planning = require('../models/planning');

async function advancedSearch(req, res) {
  try {
    const {
      startDate,
      endDate,
      minPrice,
      maxPrice,
      minDistance,
      maxDistance,
      status,
      sortBy = 'startTime',
      sortOrder = 'asc',
      page = 1,
      limit = 10
    } = req.query;

    // Construction de la requête
    const query = {};

    // Filtrage par dates
    if (startDate || endDate) {
      query.startTime = {};
      if (startDate) query.startTime.$gte = new Date(startDate);
      if (endDate) query.startTime.$lte = new Date(endDate);
    }

    // Filtrage par prix
    if (minPrice || maxPrice) {
      query.price = {};
      if (minPrice) query.price.$gte = Number(minPrice);
      if (maxPrice) query.price.$lte = Number(maxPrice);
    }

    // Filtrage par distance
    if (minDistance || maxDistance) {
      query.distance = {};
      if (minDistance) query.distance.$gte = Number(minDistance);
      if (maxDistance) query.distance.$lte = Number(maxDistance);
    }

    // Filtrage par statut
    if (status) {
      query.status = { $in: Array.isArray(status) ? status : [status] };
    }

    // Options de tri
    const sortOptions = {};
    sortOptions[sortBy] = sortOrder === 'asc' ? 1 : -1;

    // Pagination
    const skip = (Number(page) - 1) * Number(limit);

    // Exécution de la requête avec population des références
    const [reservations, total] = await Promise.all([
      Reservation.find(query)
        .populate('planningId', 'date timeSlots')
        .sort(sortOptions)
        .skip(skip)
        .limit(Number(limit))
        .lean(),
      Reservation.countDocuments(query)
    ]);

    res.status(200).json({
      success: true,
      count: reservations.length,
      total,
      page: Number(page),
      pages: Math.ceil(total / Number(limit)),
      data: reservations
    });

  } catch (error) {
    console.error('Erreur lors de la recherche avancée:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la recherche avancée',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
}

module.exports = {
  advancedSearch
};