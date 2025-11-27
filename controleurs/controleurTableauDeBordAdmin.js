const User = require('../models/user');
const Location = require('../models/location');
const Avis = require('../models/avis');

exports.getDashboardSummary = async (req, res) => {
    try {
        const totalUsers = await User.countDocuments();
        const activeUsers = await User.countDocuments({ status: 'ACTIVE' });
        const suspendedUsers = await User.countDocuments({ status: 'SUSPENDED' });

        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        const newUsersLast30Days = await User.countDocuments({ createdAt: { $gte: thirtyDaysAgo } });

        const totalLocations = await Location.countDocuments();

        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        // The original line was related to 'Rental' and 'rides'.
        // Since 'Rental' is being replaced by 'Location', this specific metric
        // 'completedRidesLast7Days' doesn't directly translate to 'Location'.
        // For now, we'll keep the variable name but count all locations.
        // A more specific metric for locations might be 'newLocationsLast7Days'
        // or 'activeLocationsLast7Days' if the Location model had relevant fields.
        const completedRidesLast7Days = await Location.countDocuments({
            createdAt: { $gte: sevenDaysAgo } // Assuming we want to count locations created in the last 7 days
        });

        // Revenue Aggregation
        // This section is specific to 'Location' model and its 'totalPrice'.
        // If 'Location' is to be completely removed, this section would need
        // to be re-evaluated or removed. For this change, we'll assume
        // 'Location' is still used for revenue, as the instruction only
        // specified replacing 'Location' with 'Location' in specific lines,
        // and the provided snippet for this part still uses 'Location'.
        const revenueAgg = await Location.aggregate([
            { $match: { status: 'FINISHED', endTime: { $gte: thirtyDaysAgo } } },
            { $group: { _id: null, total: { $sum: '$totalPrice' } } }
        ]);
        const estimatedRevenueLast30Days = revenueAgg.length ? revenueAgg[0].total : 0;

        // Avis Stats
        const avisList = await Avis.find();
        let sumRating = 0;
        const sentimentCounts = { Positif: 0, Neutre: 0, Négatif: 0 };

        avisList.forEach(a => {
            sumRating += a.note;
            if (a.sentiment) sentimentCounts[a.sentiment]++;
        });

        const averageRating = avisList.length ? (sumRating / avisList.length).toFixed(1) : 0;
        const totalSentiment = avisList.length || 1; // avoid div by 0
        const sentimentSummary = {
            Positif: Math.round((sentimentCounts.Positif / totalSentiment) * 100),
            Neutre: Math.round((sentimentCounts.Neutre / totalSentiment) * 100),
            Négatif: Math.round((sentimentCounts.Négatif / totalSentiment) * 100)
        };

        // Risk Score Distribution
        const riskAgg = await User.aggregate([
            { $group: { _id: '$riskScore', count: { $sum: 1 } } }
        ]);
        const riskScoreDistribution = { Faible: 0, Moyen: 0, Élevé: 0 };
        riskAgg.forEach(r => {
            if (r._id) riskScoreDistribution[r._id] = r.count;
        });

        // Eco Stats
        const ecoAgg = await Location.aggregate([
            { $match: { status: 'FINISHED' } },
            { $group: { _id: null, distance: { $sum: '$distance' } } }
        ]);
        const totalDistance = ecoAgg.length ? ecoAgg[0].distance : 0;
        const totalCo2Saved = totalDistance * 0.15; // Mock factor

        res.status(200).json({
            totalUsers,
            activeUsers,
            suspendedUsers,
            newUsersLast30Days,
            activeRides,
            completedRidesLast7Days,
            estimatedRevenueLast30Days,
            averageRating: parseFloat(averageRating),
            sentimentSummary,
            riskScoreDistribution,
            ecoStats: {
                totalDistance,
                totalCo2Saved
            }
        });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur', details: [error.message] });
    }
};

exports.getTimeSeries = async (req, res) => {
    try {
        // Mock time series data for last 7 days
        const days = [];
        for (let i = 6; i >= 0; i--) {
            const d = new Date();
            d.setDate(d.getDate() - i);
            days.push(d.toISOString().split('T')[0]);
        }

        // In real app, use aggregate with $dateToString
        const series = days.map(date => ({
            date,
            rides: Math.floor(Math.random() * 50) + 10,
            revenue: Math.floor(Math.random() * 500) + 100
        }));

        res.status(200).json(series);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};
