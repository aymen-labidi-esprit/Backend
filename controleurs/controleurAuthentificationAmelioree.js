const User = require('../models/user');
const Session = require('../models/session');
const ActivityLog = require('../models/activityLog');
const EmailService = require('../services/emailService');
const { UploadService } = require('../services/uploadService');
const crypto = require('crypto');
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const { OAuth2Client } = require('google-auth-library');

// Utils
const { genererToken, hacherMotDePasse, verifierMotDePasse } = require('../utils/securite');

// OAuth clients
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// ==================== REGISTRATION ====================

exports.register = async (req, res) => {
    try {
        const { email, username, password, firstName, lastName } = req.body;
        
        // Validation
        if (!email || !username || !password) {
            return res.status(400).json({
                statusCode: 400,
                message: 'Email, nom d\'utilisateur et mot de passe requis'
            });
        }
        
        if (password.length < 8) {
            return res.status(400).json({
                statusCode: 400,
                message: 'Le mot de passe doit contenir au moins 8 caractères'
            });
        }
        
        // Check existing
        const existing = await User.findOne({
            $or: [{ email: email.toLowerCase() }, { username }],
            isDeleted: { $ne: true }
        });
        
        if (existing) {
            return res.status(409).json({
                statusCode: 409,
                message: existing.email === email.toLowerCase() 
                    ? 'Cet email est déjà utilisé' 
                    : 'Ce nom d\'utilisateur est déjà pris'
            });
        }
        
        // Hash password
        const passwordHash = await hacherMotDePasse(password);
        
        // Generate verification token
        const verificationToken = crypto.randomBytes(32).toString('hex');
        const verificationTokenExpires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h
        
        // Create user
        const user = new User({
            email: email.toLowerCase(),
            username,
            passwordHash,
            firstName,
            lastName,
            status: 'PENDING_VERIFICATION',
            verificationToken,
            verificationTokenExpires
        });
        
        await user.save();
        
        // Send verification email
        await EmailService.sendVerificationEmail(user.email, verificationToken, user.username);
        
        // Log activity
        await ActivityLog.log(user._id, 'register', {
            description: 'Nouveau compte créé',
            ipAddress: req.ip,
            userAgent: req.headers['user-agent']
        });
        
        res.status(201).json({
            statusCode: 201,
            message: 'Compte créé. Veuillez vérifier votre email.',
            user: {
                id: user._id,
                email: user.email,
                username: user.username
            }
        });
    } catch (error) {
        console.error('Register error:', error);
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// ==================== EMAIL VERIFICATION ====================

exports.verifyEmail = async (req, res) => {
    try {
        const { token } = req.params;
        
        const user = await User.findOne({
            verificationToken: token,
            verificationTokenExpires: { $gt: new Date() },
            isDeleted: { $ne: true }
        });
        
        if (!user) {
            return res.status(400).json({
                statusCode: 400,
                message: 'Token invalide ou expiré'
            });
        }
        
        user.isEmailVerified = true;
        user.emailVerifiedAt = new Date();
        user.status = 'ACTIVE';
        user.verificationToken = undefined;
        user.verificationTokenExpires = undefined;
        
        await user.save();
        
        // Send welcome email
        await EmailService.sendWelcomeEmail(user.email, user.username);
        
        // Log activity
        await ActivityLog.log(user._id, 'email_verified', {
            description: 'Email vérifié'
        });
        
        res.status(200).json({
            message: 'Email vérifié avec succès',
            user: {
                id: user._id,
                email: user.email,
                username: user.username
            }
        });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Resend verification email
exports.resendVerification = async (req, res) => {
    try {
        const { email } = req.body;
        
        const user = await User.findOne({
            email: email.toLowerCase(),
            isEmailVerified: false,
            isDeleted: { $ne: true }
        });
        
        if (!user) {
            return res.status(404).json({
                statusCode: 404,
                message: 'Utilisateur non trouvé ou déjà vérifié'
            });
        }
        
        // Generate new token
        user.verificationToken = crypto.randomBytes(32).toString('hex');
        user.verificationTokenExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
        await user.save();
        
        await EmailService.sendVerificationEmail(user.email, user.verificationToken, user.username);
        
        res.status(200).json({ message: 'Email de vérification envoyé' });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// ==================== LOGIN ====================

exports.login = async (req, res) => {
    try {
        const { email, password, twoFactorCode } = req.body;
        const ip = req.ip;
        const userAgent = req.headers['user-agent'];
        
        // Find user
        const user = await User.findOne({
            email: email.toLowerCase(),
            isDeleted: { $ne: true }
        });
        
        if (!user) {
            return res.status(401).json({
                statusCode: 401,
                message: 'Email ou mot de passe incorrect'
            });
        }
        
        // Check if locked
        if (user.isLocked) {
            const remainingTime = Math.ceil((user.lockoutUntil - Date.now()) / 60000);
            return res.status(423).json({
                statusCode: 423,
                message: `Compte verrouillé. Réessayez dans ${remainingTime} minutes.`
            });
        }
        
        // Verify password
        const isValid = await verifierMotDePasse(password, user.passwordHash);
        
        if (!isValid) {
            await user.recordLoginAttempt(false, ip, userAgent);
            return res.status(401).json({
                statusCode: 401,
                message: 'Email ou mot de passe incorrect',
                remainingAttempts: Math.max(0, 5 - user.failedLoginAttempts)
            });
        }
        
        // Check email verification
        if (!user.isEmailVerified) {
            return res.status(403).json({
                statusCode: 403,
                message: 'Veuillez vérifier votre email avant de vous connecter',
                requiresVerification: true
            });
        }
        
        // Check account status
        if (user.status === 'SUSPENDED') {
            return res.status(403).json({
                statusCode: 403,
                message: 'Votre compte a été suspendu'
            });
        }
        
        // Check 2FA
        if (user.twoFactorEnabled) {
            if (!twoFactorCode) {
                return res.status(200).json({
                    requires2FA: true,
                    message: 'Code 2FA requis'
                });
            }
            
            const verified = speakeasy.totp.verify({
                secret: user.twoFactorSecret,
                encoding: 'base32',
                token: twoFactorCode,
                window: 1
            });
            
            if (!verified) {
                // Try backup code
                const usedBackup = await user.useBackupCode(twoFactorCode);
                if (!usedBackup) {
                    return res.status(401).json({
                        statusCode: 401,
                        message: 'Code 2FA invalide'
                    });
                }
            }
        }
        
        // Record successful login
        await user.recordLoginAttempt(true, ip, userAgent);
        
        // Generate token
        const token = genererToken({
            id: user._id,
            email: user.email,
            role: user.role
        });
        
        // Create session
        const session = await Session.createSession(user._id, token, {
            ipAddress: ip,
            userAgent
        });
        
        // Log activity
        await ActivityLog.log(user._id, 'login', {
            description: 'Connexion réussie',
            ipAddress: ip,
            userAgent
        });
        
        // Send login alert if from new device/location
        if (user.preferences?.notifications?.email) {
            // Check if new device (simplified check)
            const isNewDevice = !user.loginHistory.some(
                h => h.device === userAgent && h.success
            );
            
            if (isNewDevice && user.loginHistory.length > 0) {
                await EmailService.sendLoginAlert(
                    user.email, 
                    user.username,
                    { device: userAgent },
                    'Unknown'
                );
            }
        }
        
        res.status(200).json({
            message: 'Connexion réussie',
            token,
            user: {
                id: user._id,
                email: user.email,
                username: user.username,
                firstName: user.firstName,
                lastName: user.lastName,
                role: user.role,
                avatar: user.avatar?.url,
                preferences: user.preferences
            }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// ==================== LOGOUT ====================

exports.logout = async (req, res) => {
    try {
        const userId = req.utilisateur.id;
        const token = req.headers.authorization?.split(' ')[1];
        
        if (token) {
            await Session.revokeSession(token, 'logout');
        }
        
        await ActivityLog.log(userId, 'logout', {
            description: 'Déconnexion'
        });
        
        res.status(200).json({ message: 'Déconnexion réussie' });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// Logout all sessions
exports.logoutAll = async (req, res) => {
    try {
        const userId = req.utilisateur.id;
        const currentToken = req.headers.authorization?.split(' ')[1];
        
        await Session.revokeAllUserSessions(userId, currentToken, 'logout_all');
        
        await ActivityLog.log(userId, 'logout', {
            description: 'Déconnexion de toutes les sessions'
        });
        
        res.status(200).json({ message: 'Toutes les sessions ont été fermées' });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// ==================== PASSWORD RESET ====================

exports.forgotPassword = async (req, res) => {
    try {
        const { email } = req.body;
        
        const user = await User.findOne({
            email: email.toLowerCase(),
            isDeleted: { $ne: true }
        });
        
        if (!user) {
            // Don't reveal if email exists
            return res.status(200).json({
                message: 'Si cet email existe, un lien de réinitialisation a été envoyé'
            });
        }
        
        const resetToken = crypto.randomBytes(32).toString('hex');
        user.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
        user.resetPasswordExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
        await user.save();
        
        await EmailService.sendPasswordResetEmail(user.email, resetToken, user.username);
        
        res.status(200).json({
            message: 'Si cet email existe, un lien de réinitialisation a été envoyé'
        });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

exports.resetPassword = async (req, res) => {
    try {
        const { token } = req.params;
        const { password } = req.body;
        
        if (!password || password.length < 8) {
            return res.status(400).json({
                statusCode: 400,
                message: 'Le mot de passe doit contenir au moins 8 caractères'
            });
        }
        
        const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
        
        const user = await User.findOne({
            resetPasswordToken: hashedToken,
            resetPasswordExpires: { $gt: new Date() },
            isDeleted: { $ne: true }
        });
        
        if (!user) {
            return res.status(400).json({
                statusCode: 400,
                message: 'Token invalide ou expiré'
            });
        }
        
        user.passwordHash = await hacherMotDePasse(password);
        user.passwordChangedAt = new Date();
        user.resetPasswordToken = undefined;
        user.resetPasswordExpires = undefined;
        user.failedLoginAttempts = 0;
        user.lockoutUntil = undefined;
        
        if (user.status === 'LOCKED') {
            user.status = 'ACTIVE';
        }
        
        await user.save();
        
        // Revoke all sessions
        await Session.revokeAllUserSessions(user._id, null, 'password_changed');
        
        // Send confirmation
        await EmailService.sendPasswordChangedEmail(user.email, user.username);
        
        // Log activity
        await ActivityLog.log(user._id, 'password_change', {
            description: 'Mot de passe réinitialisé'
        });
        
        res.status(200).json({ message: 'Mot de passe réinitialisé avec succès' });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// ==================== TWO-FACTOR AUTHENTICATION ====================

exports.setup2FA = async (req, res) => {
    try {
        const userId = req.utilisateur.id;
        const user = await User.findById(userId);
        
        if (user.twoFactorEnabled) {
            return res.status(400).json({
                statusCode: 400,
                message: '2FA déjà activé'
            });
        }
        
        const secret = speakeasy.generateSecret({
            name: `ScootRent:${user.email}`,
            issuer: 'ScootRent'
        });
        
        // Generate QR code
        const qrCodeUrl = await QRCode.toDataURL(secret.otpauth_url);
        
        // Store secret temporarily (not enabled yet)
        user.twoFactorSecret = secret.base32;
        await user.save();
        
        res.status(200).json({
            secret: secret.base32,
            qrCode: qrCodeUrl,
            message: 'Scannez le QR code avec votre application d\'authentification'
        });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

exports.verify2FA = async (req, res) => {
    try {
        const userId = req.utilisateur.id;
        const { code } = req.body;
        
        const user = await User.findById(userId);
        
        if (!user.twoFactorSecret) {
            return res.status(400).json({
                statusCode: 400,
                message: 'Veuillez d\'abord configurer le 2FA'
            });
        }
        
        const verified = speakeasy.totp.verify({
            secret: user.twoFactorSecret,
            encoding: 'base32',
            token: code,
            window: 1
        });
        
        if (!verified) {
            return res.status(400).json({
                statusCode: 400,
                message: 'Code invalide'
            });
        }
        
        // Generate backup codes
        const backupCodes = Array(10).fill(null).map(() => 
            crypto.randomBytes(4).toString('hex').toUpperCase()
        );
        
        await user.enable2FA(user.twoFactorSecret, backupCodes);
        
        // Send confirmation email
        await EmailService.send2FAEnabled(user.email, user.username);
        
        // Log activity
        await ActivityLog.log(userId, '2fa_enabled', {
            description: '2FA activé'
        });
        
        res.status(200).json({
            message: '2FA activé avec succès',
            backupCodes
        });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

exports.disable2FA = async (req, res) => {
    try {
        const userId = req.utilisateur.id;
        const { password, code } = req.body;
        
        const user = await User.findById(userId);
        
        // Verify password
        const isValid = await verifierMotDePasse(password, user.passwordHash);
        if (!isValid) {
            return res.status(401).json({
                statusCode: 401,
                message: 'Mot de passe incorrect'
            });
        }
        
        // Verify 2FA code
        const verified = speakeasy.totp.verify({
            secret: user.twoFactorSecret,
            encoding: 'base32',
            token: code,
            window: 1
        });
        
        if (!verified) {
            return res.status(400).json({
                statusCode: 400,
                message: 'Code 2FA invalide'
            });
        }
        
        await user.disable2FA();
        
        // Log activity
        await ActivityLog.log(userId, '2fa_disabled', {
            description: '2FA désactivé'
        });
        
        res.status(200).json({ message: '2FA désactivé' });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// ==================== OAUTH ====================

exports.googleAuth = async (req, res) => {
    try {
        const { idToken } = req.body;
        
        const ticket = await googleClient.verifyIdToken({
            idToken,
            audience: process.env.GOOGLE_CLIENT_ID
        });
        
        const payload = ticket.getPayload();
        const { sub: googleId, email, name, picture } = payload;
        
        // Find existing user
        let user = await User.findByOAuth('google', googleId);
        
        if (!user) {
            // Check if email already exists
            user = await User.findByEmail(email);
            
            if (user) {
                // Link Google account to existing user
                user.oauth.google = {
                    id: googleId,
                    email
                };
                if (!user.avatar?.url && picture) {
                    user.avatar = { url: picture };
                }
                await user.save();
            } else {
                // Create new user
                const username = email.split('@')[0] + '_' + crypto.randomBytes(3).toString('hex');
                
                user = new User({
                    email,
                    username,
                    passwordHash: await hacherMotDePasse(crypto.randomBytes(32).toString('hex')),
                    firstName: name?.split(' ')[0],
                    lastName: name?.split(' ').slice(1).join(' '),
                    isEmailVerified: true,
                    emailVerifiedAt: new Date(),
                    status: 'ACTIVE',
                    avatar: picture ? { url: picture } : undefined,
                    oauth: {
                        google: { id: googleId, email }
                    }
                });
                
                await user.save();
                
                // Send welcome email
                await EmailService.sendWelcomeEmail(user.email, user.username);
            }
        }
        
        // Generate token
        const token = genererToken({
            id: user._id,
            email: user.email,
            role: user.role
        });
        
        // Create session
        await Session.createSession(user._id, token, {
            ipAddress: req.ip,
            userAgent: req.headers['user-agent']
        });
        
        res.status(200).json({
            message: 'Connexion Google réussie',
            token,
            user: {
                id: user._id,
                email: user.email,
                username: user.username,
                firstName: user.firstName,
                lastName: user.lastName,
                avatar: user.avatar?.url
            }
        });
    } catch (error) {
        console.error('Google auth error:', error);
        res.status(500).json({ statusCode: 500, message: 'Erreur d\'authentification Google' });
    }
};

exports.facebookAuth = async (req, res) => {
    try {
        const { accessToken } = req.body;
        
        // Verify token with Facebook
        const response = await fetch(
            `https://graph.facebook.com/me?fields=id,email,first_name,last_name,picture&access_token=${accessToken}`
        );
        
        if (!response.ok) {
            return res.status(401).json({
                statusCode: 401,
                message: 'Token Facebook invalide'
            });
        }
        
        const data = await response.json();
        const { id: facebookId, email, first_name, last_name, picture } = data;
        
        if (!email) {
            return res.status(400).json({
                statusCode: 400,
                message: 'Email requis pour l\'inscription'
            });
        }
        
        // Find or create user (similar to Google)
        let user = await User.findByOAuth('facebook', facebookId);
        
        if (!user) {
            user = await User.findByEmail(email);
            
            if (user) {
                user.oauth.facebook = { id: facebookId, email };
                await user.save();
            } else {
                const username = email.split('@')[0] + '_' + crypto.randomBytes(3).toString('hex');
                
                user = new User({
                    email,
                    username,
                    passwordHash: await hacherMotDePasse(crypto.randomBytes(32).toString('hex')),
                    firstName: first_name,
                    lastName: last_name,
                    isEmailVerified: true,
                    status: 'ACTIVE',
                    avatar: picture?.data?.url ? { url: picture.data.url } : undefined,
                    oauth: { facebook: { id: facebookId, email } }
                });
                
                await user.save();
            }
        }
        
        const token = genererToken({ id: user._id, email: user.email, role: user.role });
        await Session.createSession(user._id, token, { ipAddress: req.ip, userAgent: req.headers['user-agent'] });
        
        res.status(200).json({
            message: 'Connexion Facebook réussie',
            token,
            user: {
                id: user._id,
                email: user.email,
                username: user.username,
                avatar: user.avatar?.url
            }
        });
    } catch (error) {
        console.error('Facebook auth error:', error);
        res.status(500).json({ statusCode: 500, message: 'Erreur d\'authentification Facebook' });
    }
};

// ==================== PROFILE ====================

exports.getProfile = async (req, res) => {
    try {
        const userId = req.utilisateur.id;
        const user = await User.findById(userId).select('-passwordHash -twoFactorSecret -twoFactorBackupCodes');
        
        if (!user) {
            return res.status(404).json({ statusCode: 404, message: 'Utilisateur non trouvé' });
        }
        
        res.status(200).json(user);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

exports.updateProfile = async (req, res) => {
    try {
        const userId = req.utilisateur.id;
        const allowedUpdates = ['firstName', 'lastName', 'phoneNumber', 'dateOfBirth', 'bio', 'gender', 'address'];
        
        const updates = {};
        allowedUpdates.forEach(field => {
            if (req.body[field] !== undefined) {
                updates[field] = req.body[field];
            }
        });
        
        const user = await User.findByIdAndUpdate(userId, updates, { new: true })
            .select('-passwordHash -twoFactorSecret');
        
        res.status(200).json({ message: 'Profil mis à jour', user });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

exports.updateAvatar = async (req, res) => {
    try {
        const userId = req.utilisateur.id;
        
        if (!req.file) {
            return res.status(400).json({ statusCode: 400, message: 'Image requise' });
        }
        
        const user = await User.findById(userId);
        
        // Delete old avatar if exists
        if (user.avatar?.key) {
            await UploadService.deleteFile(user.avatar.key);
        }
        
        // Upload new avatar
        const result = await UploadService.uploadAvatar(req.file, userId);
        await user.updateAvatar(result.url, result.key);
        
        res.status(200).json({
            message: 'Avatar mis à jour',
            avatar: result.url
        });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

exports.deleteAvatar = async (req, res) => {
    try {
        const userId = req.utilisateur.id;
        const user = await User.findById(userId);
        
        const oldKey = await user.removeAvatar();
        
        if (oldKey) {
            await UploadService.deleteFile(oldKey);
        }
        
        res.status(200).json({ message: 'Avatar supprimé' });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

exports.updatePreferences = async (req, res) => {
    try {
        const userId = req.utilisateur.id;
        const user = await User.findById(userId);
        
        await user.updatePreferences(req.body);
        
        res.status(200).json({
            message: 'Préférences mises à jour',
            preferences: user.preferences
        });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// ==================== SESSIONS ====================

exports.getActiveSessions = async (req, res) => {
    try {
        const userId = req.utilisateur.id;
        const currentToken = req.headers.authorization?.split(' ')[1];
        
        const sessions = await Session.find({
            user: userId,
            isActive: true
        }).sort({ lastActivity: -1 });
        
        const formatted = sessions.map(s => ({
            id: s._id,
            device: s.deviceInfo,
            location: s.location,
            lastActivity: s.lastActivity,
            createdAt: s.createdAt,
            isCurrent: s.token === currentToken
        }));
        
        res.status(200).json(formatted);
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

exports.revokeSession = async (req, res) => {
    try {
        const { sessionId } = req.params;
        const userId = req.utilisateur.id;
        
        const session = await Session.findOne({ _id: sessionId, user: userId });
        
        if (!session) {
            return res.status(404).json({ statusCode: 404, message: 'Session non trouvée' });
        }
        
        session.isActive = false;
        session.revokedAt = new Date();
        session.revokedReason = 'user_revoked';
        await session.save();
        
        res.status(200).json({ message: 'Session révoquée' });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

// ==================== DELETE ACCOUNT ====================

exports.deleteAccount = async (req, res) => {
    try {
        const userId = req.utilisateur.id;
        const { password, reason } = req.body;
        
        const user = await User.findById(userId);
        
        // Verify password
        const isValid = await verifierMotDePasse(password, user.passwordHash);
        if (!isValid) {
            return res.status(401).json({
                statusCode: 401,
                message: 'Mot de passe incorrect'
            });
        }
        
        // Soft delete
        await user.softDelete(userId, reason);
        
        // Revoke all sessions
        await Session.revokeAllUserSessions(userId, null, 'account_deleted');
        
        // Log activity
        await ActivityLog.log(userId, 'account_deleted', {
            description: 'Compte supprimé par l\'utilisateur',
            metadata: { reason }
        });
        
        res.status(200).json({ message: 'Compte supprimé' });
    } catch (error) {
        res.status(500).json({ statusCode: 500, message: 'Erreur serveur' });
    }
};

module.exports = exports;
