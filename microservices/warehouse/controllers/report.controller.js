const Boutique = require('../models/boutique.model');

exports.generateInventoryReport = async (req, res) => {
    try {
        const boutiques = await Boutique.aggregate([
            {
                $lookup: {
                    from: 'warehouses',
                    localField: 'associatedWarehouse',
                    foreignField: '_id',
                    as: 'warehouse'
                }
            },
            { $unwind: { path: '$warehouse', preserveNullAndEmptyArrays: true } },
            {
                $project: {
                    name: 1,
                    inventory: 1,
                    'warehouse.name': 1,
                    'warehouse.inventory': 1,
                    'warehouse.maxCapacity': 1,
                    fillRatio: {
                        $cond: {
                            if: { $eq: ['$warehouse.maxCapacity', 0] },
                            then: 0,
                            else: {
                                $multiply: [
                                    { $divide: [{ $add: ['$inventory', '$warehouse.inventory'] }, '$warehouse.maxCapacity'] },
                                    100
                                ]
                            }
                        }
                    }
                }
            }
        ]);

        if (!boutiques.length) return res.status(404).json({ error: 'No data found' });
        res.json(boutiques);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};