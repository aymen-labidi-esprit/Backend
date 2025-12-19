const mongoose = require('mongoose');
const axios = require('axios'); // Pour appeler l'API AI
const Boutique = require('../models/boutique.model');
const Warehouse = require('../models/warehouse.model');


exports.createBoutique = async (req, res) => {
    try {
        const boutique = new Boutique(req.body);
        await boutique.save();
        res.status(201).json(boutique);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};
exports.getAllBoutiques = async (req, res) => {
    const boutiques = await Boutique.find();
    res.json(boutiques);
};
exports.getBoutiqueById = async (req, res) => {
    const boutique = await Boutique.findById(req.params.id);
    if (!boutique) return res.status(404).json({ error: 'Not found' });
    res.json(boutique);
};
exports.updateBoutique = async (req, res) => {
    const boutique = await Boutique.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(boutique);
};
exports.deleteBoutique = async (req, res) => {
    await Boutique.findByIdAndDelete(req.params.id);
    res.json({ message: 'Deleted' });
};


exports.autoAssociateNearest = async (req, res) => {
    try {
        const boutique = await Boutique.findById(req.params.id);
        if (!boutique) return res.status(404).json({ error: 'Boutique not found' });

        const nearest = await Warehouse.aggregate([
            {
                $geoNear: {
                    near: boutique.location,
                    distanceField: 'distance',
                    spherical: true,
                    query: { inventory: { $gt: 0 } }
                }
            },
            { $limit: 1 }
        ]);

        if (!nearest.length) return res.status(404).json({ error: 'Aucun warehouse avec stock trouvé' });

        // 
        boutique.associatedWarehouse = nearest[0]._id;
        await boutique.save();

        res.json({
            message: "Association automatique réussie",
            warehouse: nearest[0].name,
            distance: (nearest[0].distance / 1000).toFixed(2) + ' km'
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};


exports.transferStock = async (req, res) => {
    try {
        const { amount } = req.body;
        if (!amount || amount <= 0) return res.status(400).json({ error: 'Amount must be positive' });

        
        const boutique = await Boutique.findById(req.params.id);
        if (!boutique) return res.status(404).json({ error: 'Boutique not found' });
        if (!boutique.associatedWarehouse) return res.status(400).json({ error: 'No associated warehouse' });

        const warehouse = await Warehouse.findById(boutique.associatedWarehouse);
        if (!warehouse) return res.status(404).json({ error: 'Warehouse not found' });
        if (warehouse.inventory < amount) return res.status(400).json({ error: 'Insufficient stock in warehouse' });

        
        warehouse.inventory -= amount;
        boutique.inventory += amount;

        
        await warehouse.save();
        await boutique.save();

        res.json({ message: 'Transfer successful', boutiqueInventory: boutique.inventory, warehouseInventory: warehouse.inventory });
    } catch (error) {
       
        res.status(500).json({ error: error.message });
    }
};


exports.predictStockWithAI = async (req, res) => {
    try {
       
        const boutique = await Boutique.findById(req.params.id);
        if (!boutique) return res.status(404).json({ error: 'Boutique not found' });

        if (!process.env.OPENAI_API_KEY) {
            return res.status(503).json({ 
                error: "Clé API OpenAI manquante.",
                message: "Veuillez définir OPENAI_API_KEY dans votre fichier .env."
            });
        }

        
        const prompt = `Je gère une boutique de trottinettes nommée "${boutique.name}" située à l'adresse "${boutique.address}" aux coordonnées [${boutique.location.coordinates}].
        Agis comme un expert en logistique urbaine spécialisé dans les micro-mobilités. Analyse l'emplacement (en te basant sur l'adresse et les coordonnées) pour déterminer si c'est une zone à fort trafic touristique, étudiante, ou résidentielle. 
        Recommande un niveau de stock idéal (nombre de trottinettes) pour que la boutique puisse répondre à la demande sans être surchargée.
        Réponds UNIQUEMENT avec un objet JSON qui respecte ce format exact : {"analysis": "Votre analyse complète de la zone.", "recommendedStock": 0}`;

       
        const response = await axios.post('https://api.openai.com/v1/chat/completions', {
            model: "gpt-3.5-turbo",
            messages: [{ role: "user", content: prompt }],
            
            response_format: { type: "json_object" } 
        }, { 
            headers: { 
                'Content-Type': 'application/json',
                Authorization: `Bearer ${process.env.OPENAI_API_KEY}` 
            } 
        });

        
        const aiResponseText = response.data.choices[0].message.content.trim();
       
        const aiResponse = JSON.parse(aiResponseText); 

        res.json({
            boutique: boutique.name,
            ai_prediction: aiResponse
        });

    } catch (error) {
        console.error("Erreur lors de l'appel OpenAI:", error.response ? error.response.data : error.message);
        res.status(500).json({ error: "Erreur IA: Impossible de contacter le service de prédiction ou de parser la réponse.", details: error.message });
    }
};

exports.findEmergencyStock = async (req, res) => {
    try {
        
        const currentBoutique = await Boutique.findById(req.params.id);
        if (!currentBoutique) return res.status(404).json({ error: 'Boutique introuvable' });

    
        const helpers = await Boutique.aggregate([
            {
                $geoNear: {
                    near: currentBoutique.location,
                    distanceField: 'distance', 
                    spherical: true,
                    
                    query: { 
                        _id: { $ne: currentBoutique._id },
                        inventory: { $gte: 5 }             
                    }
                }
            },
            { $limit: 3 }, 
            {
                $project: {
                    name: 1,
                    phone: 1,
                    inventory: 1,
                    distance: 1,
                    address: 1
                }
            }
        ]);

        if (!helpers.length) {
            return res.status(200).json({ message: "Aucune boutique voisine n'a assez de stock pour vous aider." });
        }

        
        const results = helpers.map(b => ({
            ...b,
            distance: (b.distance / 1000).toFixed(2) + ' km'
        }));

        res.json({
            message: "Dépannage possible ! Voici les voisins avec du stock :",
            boutiques_voisines: results
        });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};