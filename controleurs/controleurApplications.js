const ConnectedApp = require('../models/connectedApp');
const UserAppAuthorization = require('../models/userAppAuthorization');
const crypto = require('crypto');

// Helper to generate credentials
const generateCredentials = () => {
    return {
        clientId: 'client_' + crypto.randomBytes(8).toString('hex'),
        clientSecret: 'secret_' + crypto.randomBytes(16).toString('hex')
    };
};

// --- Admin Operations ---

exports.listApps = async (req, res) => {
    try {
        const { status, type } = req.query;
        const filter = {};
        if (status) filter.status = status;
        if (type) filter.type = type;

        const apps = await ConnectedApp.find(filter).sort({ createdAt: -1 });
        res.status(200).json(apps);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

exports.createApp = async (req, res) => {
    try {
        const { name, description, type, scopes, icon } = req.body;
        const { clientId, clientSecret } = generateCredentials();

        const newApp = new ConnectedApp({
            name,
            description,
            type,
            scopes,
            icon,
            clientId,
            clientSecret, // In prod, hash this!
            status: 'Actif'
        });

        await newApp.save();
        res.status(201).json(newApp);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur', details: [error.message] });
    }
};

exports.updateApp = async (req, res) => {
    try {
        const { id } = req.params;
        const updateData = req.body;

        // Prevent updating credentials directly here
        delete updateData.clientId;
        delete updateData.clientSecret;

        const app = await ConnectedApp.findByIdAndUpdate(id, updateData, { new: true });
        if (!app) return res.status(404).json({ statusCode: 404, message: 'App non trouvée' });

        res.status(200).json(app);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

exports.revokeApp = async (req, res) => {
    try {
        const { id } = req.params;
        const app = await ConnectedApp.findByIdAndUpdate(id, { status: 'Révoqué' }, { new: true });

        if (!app) return res.status(404).json({ statusCode: 404, message: 'App non trouvée' });

        // Revoke all user authorizations
        await UserAppAuthorization.updateMany({ app: id }, { revokedAt: new Date() });

        res.status(200).json(app);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// --- User Operations ---

exports.getUserApps = async (req, res) => {
    try {
        const auths = await UserAppAuthorization.find({
            user: req.utilisateur.id,
            revokedAt: null
        }).populate('app');

        res.status(200).json(auths);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

exports.authorizeApp = async (req, res) => {
    try {
        const { appId } = req.params;
        const { scopes } = req.body;
        const userId = req.utilisateur.id;

        const app = await ConnectedApp.findById(appId);
        if (!app || app.status !== 'Actif') {
            return res.status(404).json({ statusCode: 404, message: 'App non disponible' });
        }

        // Validate scopes
        const invalidScopes = scopes.filter(s => !app.scopes.includes(s));
        if (invalidScopes.length > 0) {
            return res.status(400).json({ statusCode: 400, message: 'Scopes invalides' });
        }

        const auth = await UserAppAuthorization.findOneAndUpdate(
            { user: userId, app: appId },
            { scopes, revokedAt: null },
            { upsert: true, new: true }
        );

        res.status(200).json(auth);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

exports.revokeUserApp = async (req, res) => {
    try {
        const { appId } = req.params;
        const userId = req.utilisateur.id;

        await UserAppAuthorization.findOneAndUpdate(
            { user: userId, app: appId },
            { revokedAt: new Date() }
        );

        res.status(200).json({ statusCode: 200, message: 'Accès révoqué' });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};
