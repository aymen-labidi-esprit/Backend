const User = require('../models/user');
const Trottinette = require('../models/trottinette');
const Location = require('../models/location');
const Avis = require('../models/avis');
const Message = require('../models/message');
const UserAppAuthorization = require('../models/userAppAuthorization');
const { hacherMotDePasse, comparerMotDePasse, genererToken } = require('../utils/securite');
const { tokenBlacklist } = require('../middleware/auth');
const crypto = require('crypto');
const emailService = require('../utils/emailService');

// --- Auth & Basic CRUD (Existing) ---

exports.register = async (req, res) => {
    try {
        const { email, password, username, firstName, lastName, language } = req.body;

        const existingEmail = await User.findOne({ email });
        if (existingEmail) {
            return res.status(409).json({ statusCode: 409, message: 'Cet email est déjà utilisé' });
        }

        const existingUsername = await User.findOne({ username });
        if (existingUsername) {
            return res.status(409).json({ statusCode: 409, message: 'Ce nom d\'utilisateur est déjà pris' });
        }

        const passwordHash = await hacherMotDePasse(password);
        const verificationToken = crypto.randomBytes(32).toString('hex');
        const verificationTokenExpires = Date.now() + 24 * 60 * 60 * 1000; // 24 hours

        const newUser = new User({
            email,
            username,
            passwordHash,
            firstName,
            lastName,
            language,
            role: 'user',
            status: 'ACTIVE', // Account is active but needs verification
            isEmailVerified: false,
            verificationToken,
            verificationTokenExpires,
            joinDate: new Date()
        });

        await newUser.save();

        // Send verification email
        await emailService.sendVerificationEmail(email, verificationToken);

        res.status(201).json({
            statusCode: 201,
            message: 'Compte créé avec succès. Veuillez vérifier votre email pour activer votre compte.'
        });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur', details: [error.message] });
    }
};

exports.login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ statusCode: 400, message: 'Email et mot de passe requis' });
        }

        const user = await User.findOne({ email });
        if (!user) {
            return res.status(401).json({ statusCode: 401, message: 'Identifiants invalides' });
        }

        if (['LOCKED', 'DELETED', 'SUSPENDED'].includes(user.status)) {
            return res.status(401).json({ statusCode: 401, message: 'Compte verrouillé, suspendu ou supprimé' });
        }

        if (!user.isEmailVerified) {
            return res.status(403).json({ statusCode: 403, message: 'Veuillez vérifier votre adresse email avant de vous connecter' });
        }

        const isMatch = await comparerMotDePasse(password, user.passwordHash);
        if (!isMatch) {
            return res.status(401).json({ statusCode: 401, message: 'Identifiants invalides' });
        }

        const token = genererToken(user);
        const userResponse = user.toObject();
        delete userResponse.passwordHash;

        res.status(200).json({
            statusCode: 200,
            message: 'Connexion réussie',
            token,
            user: userResponse
        });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur', details: [error.message] });
    }
};

exports.logout = (req, res) => {
    if (req.token) {
        tokenBlacklist.add(req.token);
    }
    res.status(200).json({ statusCode: 200, message: 'Déconnexion réussie' });
};

exports.getProfile = async (req, res) => {
    try {
        const user = await User.findById(req.utilisateur.id).select('-passwordHash');
        if (!user) {
            return res.status(404).json({ statusCode: 404, message: 'Utilisateur non trouvé' });
        }
        res.status(200).json(user);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

exports.requestPasswordReset = async (req, res) => {
    try {
        const { email } = req.body;
        const user = await User.findOne({ email });

        if (!user) {
            // Security: Don't reveal if user exists
            return res.status(200).json({ statusCode: 200, message: 'Si l\'email existe, un lien de réinitialisation a été envoyé.' });
        }

        const resetToken = crypto.randomBytes(32).toString('hex');
        user.resetPasswordToken = resetToken;
        user.resetPasswordExpires = Date.now() + 3600000; // 1 hour
        await user.save();

        await emailService.sendPasswordResetEmail(email, resetToken);

        res.status(200).json({ statusCode: 200, message: 'Si l\'email existe, un lien de réinitialisation a été envoyé.' });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

exports.confirmPasswordReset = async (req, res) => {
    try {
        const { token, newPassword } = req.body;

        const user = await User.findOne({
            resetPasswordToken: token,
            resetPasswordExpires: { $gt: Date.now() }
        });

        if (!user) {
            return res.status(400).json({ statusCode: 400, message: 'Jeton de réinitialisation invalide ou expiré' });
        }

        if (!newPassword || newPassword.length < 8) {
            return res.status(400).json({ statusCode: 400, message: 'Le mot de passe doit contenir au moins 8 caractères' });
        }

        user.passwordHash = await hacherMotDePasse(newPassword);
        user.resetPasswordToken = undefined;
        user.resetPasswordExpires = undefined;
        await user.save();

        res.status(200).json({ statusCode: 200, message: 'Mot de passe réinitialisé avec succès. Vous pouvez vous connecter.' });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Admin: Delete User (Soft or Hard)
exports.deleteUser = async (req, res) => {
    try {
        const { id } = req.params;
        // Soft delete: set status to DELETED
        const user = await User.findByIdAndUpdate(id, { status: 'DELETED' }, { new: true });

        if (!user) {
            return res.status(404).json({ statusCode: 404, message: 'Utilisateur non trouvé' });
        }

        res.status(200).json({ statusCode: 200, message: 'Utilisateur supprimé (soft delete)' });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

exports.verifyEmail = async (req, res) => {
    try {
        const { token } = req.params;

        const user = await User.findOne({
            verificationToken: token,
            verificationTokenExpires: { $gt: Date.now() }
        });

        if (!user) {
            return res.status(400).json({ statusCode: 400, message: 'Jeton de vérification invalide ou expiré' });
        }

        user.isEmailVerified = true;
        user.verificationToken = undefined;
        user.verificationTokenExpires = undefined;
        await user.save();

        res.status(200).json({ statusCode: 200, message: 'Email vérifié avec succès. Vous pouvez maintenant vous connecter.' });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

exports.resendVerification = async (req, res) => {
    try {
        const { email } = req.body;
        const user = await User.findOne({ email });

        if (!user) {
            return res.status(404).json({ statusCode: 404, message: 'Utilisateur non trouvé' });
        }

        if (user.isEmailVerified) {
            return res.status(400).json({ statusCode: 400, message: 'Ce compte est déjà vérifié' });
        }

        const verificationToken = crypto.randomBytes(32).toString('hex');
        user.verificationToken = verificationToken;
        user.verificationTokenExpires = Date.now() + 24 * 60 * 60 * 1000;
        await user.save();

        await emailService.sendVerificationEmail(email, verificationToken);

        res.status(200).json({ statusCode: 200, message: 'Email de vérification renvoyé' });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// --- Admin Features (ScootAdmin Pro) ---

exports.adminDashboard = async (req, res) => {
    // Kept for backward compatibility, but logic moved to adminDashboardController
    try {
        const totalUsers = await User.countDocuments();
        const activeUsers = await User.countDocuments({ status: 'ACTIVE' });
        const lockedUsers = await User.countDocuments({ status: 'LOCKED' });
        const totalTrottinettes = await Trottinette.countDocuments();
        const totalLocations = await Location.countDocuments();

        res.status(200).json({
            users: { total: totalUsers, active: activeUsers, locked: lockedUsers },
            trottinettes: { total: totalTrottinettes },
            locations: { total: totalLocations }
        });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

exports.adminUpdatePassword = async (req, res) => {
    try {
        const { id } = req.params;
        const { newPassword } = req.body;
        if (!newPassword) return res.status(400).json({ statusCode: 400, message: 'Nouveau mot de passe requis' });
        const passwordHash = await hacherMotDePasse(newPassword);
        await User.findByIdAndUpdate(id, { passwordHash });
        res.status(200).json({ statusCode: 200, message: 'Mot de passe mis à jour' });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// List users with filters
exports.listUsers = async (req, res) => {
    try {
        const { status, role, riskScore } = req.query;
        const filter = {};
        if (status) filter.status = status;
        if (role) filter.role = role;
        if (riskScore) filter.riskScore = riskScore;

        const users = await User.find(filter).select('-passwordHash').sort({ createdAt: -1 });
        res.status(200).json(users);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Get single user details (Admin)
exports.getUserDetails = async (req, res) => {
    try {
        const user = await User.findById(req.params.id).select('-passwordHash');
        if (!user) return res.status(404).json({ statusCode: 404, message: 'Utilisateur non trouvé' });
        res.status(200).json(user);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Update user status/risk/wallet (Admin)
exports.updateUser = async (req, res) => {
    try {
        const { status, riskScore, walletBalance, telemetry } = req.body;
        const updateData = {};
        if (status) updateData.status = status;
        if (riskScore) updateData.riskScore = riskScore;
        if (walletBalance !== undefined) updateData.walletBalance = walletBalance;
        if (telemetry) updateData.telemetry = telemetry;

        const user = await User.findByIdAndUpdate(req.params.id, updateData, { new: true }).select('-passwordHash');
        if (!user) return res.status(404).json({ statusCode: 404, message: 'Utilisateur non trouvé' });

        res.status(200).json(user);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// --- User Portal (ScootAdmin Pro) ---

exports.getUserPortal = async (req, res) => {
    try {
        const userId = req.utilisateur.id;

        // 1. Enriched User Profile
        const user = await User.findById(userId).select('-passwordHash');

        // 2. Recent Rides
        const rides = await Rental.find({ user: userId }).sort({ startTime: -1 }).limit(5).populate('scooter');

        // 3. Reviews (Written by user)
        const reviews = await Avis.find({ auteur: userId }).sort({ createdAt: -1 }).limit(5);

        // 4. Chat Session (Simplified)
        const lastMessage = await Message.findOne({
            $or: [{ sender: userId }, { receiver: userId }]
        }).sort({ createdAt: -1 });

        const chatSession = {
            hasChat: !!lastMessage,
            lastMessageDate: lastMessage ? lastMessage.createdAt : null
        };

        // 5. Authorized Apps
        const apps = await UserAppAuthorization.find({ user: userId }).populate('app');

        res.status(200).json({
            user,
            rides,
            reviews,
            chat: chatSession,
            apps
        });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur', details: [error.message] });
    }
};
