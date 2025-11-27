const nodemailer = require('nodemailer');
const path = require('path');
const fs = require('fs').promises;

// ==================== CONFIGURATION ====================

const config = {
    smtp: {
        host: process.env.SMTP_HOST || 'smtp.mailtrap.io',
        port: parseInt(process.env.SMTP_PORT) || 587,
        secure: process.env.SMTP_SECURE === 'true',
        auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS
        }
    },
    from: {
        name: process.env.EMAIL_FROM_NAME || 'ScootRent',
        email: process.env.EMAIL_FROM_ADDRESS || 'noreply@scootrent.com'
    },
    frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
    supportEmail: process.env.SUPPORT_EMAIL || 'support@scootrent.com'
};

// Create transporter
const transporter = nodemailer.createTransport(config.smtp);

// Verify connection
transporter.verify().then(() => {
    console.log('✅ Service email connecté');
}).catch((err) => {
    console.warn('⚠️ Service email non disponible:', err.message);
});

// ==================== EMAIL TEMPLATES ====================

const templates = {
    // Base layout
    baseLayout: (content, title = 'ScootRent') => `
<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${title}</title>
    <style>
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f4f4f4; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
        .header h1 { color: white; margin: 0; font-size: 28px; }
        .header .logo { font-size: 40px; margin-bottom: 10px; }
        .content { background: white; padding: 40px; border-radius: 0 0 10px 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        .button { display: inline-block; padding: 14px 30px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; text-decoration: none; border-radius: 25px; font-weight: bold; margin: 20px 0; }
        .button:hover { opacity: 0.9; }
        .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
        .info-box { background: #f8f9fa; border-left: 4px solid #667eea; padding: 15px; margin: 20px 0; border-radius: 0 5px 5px 0; }
        .warning-box { background: #fff3cd; border-left: 4px solid #ffc107; padding: 15px; margin: 20px 0; border-radius: 0 5px 5px 0; }
        .success-box { background: #d4edda; border-left: 4px solid #28a745; padding: 15px; margin: 20px 0; border-radius: 0 5px 5px 0; }
        .stats { display: flex; justify-content: space-around; text-align: center; margin: 20px 0; }
        .stat { padding: 10px; }
        .stat-value { font-size: 24px; font-weight: bold; color: #667eea; }
        .stat-label { font-size: 12px; color: #666; }
        hr { border: none; border-top: 1px solid #eee; margin: 20px 0; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <div class="logo">🛴</div>
            <h1>ScootRent</h1>
        </div>
        <div class="content">
            ${content}
        </div>
        <div class="footer">
            <p>© ${new Date().getFullYear()} ScootRent - Location de trottinettes électriques</p>
            <p>Cet email a été envoyé automatiquement, merci de ne pas y répondre.</p>
            <p><a href="${config.frontendUrl}/unsubscribe">Se désabonner</a> | <a href="${config.frontendUrl}/privacy">Politique de confidentialité</a></p>
        </div>
    </div>
</body>
</html>`,

    // Verification email
    verification: (username, token) => templates.baseLayout(`
        <h2>Bienvenue ${username} ! 👋</h2>
        <p>Merci de vous être inscrit sur ScootRent. Pour activer votre compte, veuillez cliquer sur le bouton ci-dessous :</p>
        
        <div style="text-align: center;">
            <a href="${config.frontendUrl}/verify-email/${token}" class="button">✓ Vérifier mon email</a>
        </div>
        
        <div class="info-box">
            <strong>Ce lien expire dans 24 heures.</strong><br>
            Si vous n'avez pas créé de compte, ignorez cet email.
        </div>
        
        <p>Ou copiez ce lien dans votre navigateur :</p>
        <p style="word-break: break-all; color: #666; font-size: 12px;">${config.frontendUrl}/verify-email/${token}</p>
    `, 'Vérifiez votre email - ScootRent'),

    // Password reset
    passwordReset: (username, token) => templates.baseLayout(`
        <h2>Réinitialisation de mot de passe 🔐</h2>
        <p>Bonjour ${username},</p>
        <p>Vous avez demandé la réinitialisation de votre mot de passe. Cliquez sur le bouton ci-dessous pour en créer un nouveau :</p>
        
        <div style="text-align: center;">
            <a href="${config.frontendUrl}/reset-password/${token}" class="button">🔑 Réinitialiser mon mot de passe</a>
        </div>
        
        <div class="warning-box">
            <strong>⚠️ Ce lien expire dans 1 heure.</strong><br>
            Si vous n'avez pas fait cette demande, ignorez cet email. Votre mot de passe restera inchangé.
        </div>
    `, 'Réinitialisation de mot de passe - ScootRent'),

    // Password changed
    passwordChanged: (username) => templates.baseLayout(`
        <h2>Mot de passe modifié ✅</h2>
        <p>Bonjour ${username},</p>
        
        <div class="success-box">
            Votre mot de passe a été modifié avec succès le ${new Date().toLocaleDateString('fr-FR')} à ${new Date().toLocaleTimeString('fr-FR')}.
        </div>
        
        <div class="warning-box">
            <strong>Ce n'était pas vous ?</strong><br>
            Si vous n'avez pas effectué cette modification, contactez immédiatement notre support à <a href="mailto:${config.supportEmail}">${config.supportEmail}</a>.
        </div>
    `, 'Mot de passe modifié - ScootRent'),

    // Login alert
    loginAlert: (username, deviceInfo, location) => templates.baseLayout(`
        <h2>Nouvelle connexion détectée 🔔</h2>
        <p>Bonjour ${username},</p>
        <p>Une nouvelle connexion à votre compte a été détectée :</p>
        
        <div class="info-box">
            <strong>📱 Appareil :</strong> ${deviceInfo.device || 'Inconnu'}<br>
            <strong>🌐 Navigateur :</strong> ${deviceInfo.browser || 'Inconnu'}<br>
            <strong>📍 Localisation :</strong> ${location || 'Inconnue'}<br>
            <strong>🕐 Date :</strong> ${new Date().toLocaleDateString('fr-FR')} à ${new Date().toLocaleTimeString('fr-FR')}
        </div>
        
        <div class="warning-box">
            <strong>Ce n'était pas vous ?</strong><br>
            <a href="${config.frontendUrl}/security">Sécurisez votre compte immédiatement</a>
        </div>
    `, 'Nouvelle connexion - ScootRent'),

    // Rental started
    rentalStarted: (username, rental) => templates.baseLayout(`
        <h2>Location démarrée ! 🛴</h2>
        <p>Bonjour ${username},</p>
        <p>Votre location a bien démarré. Bonne route !</p>
        
        <div class="info-box">
            <strong>🛴 Trottinette :</strong> ${rental.scooterModel}<br>
            <strong>📍 Point de départ :</strong> ${rental.startLocation || 'Non spécifié'}<br>
            <strong>🕐 Heure de début :</strong> ${new Date(rental.startTime).toLocaleString('fr-FR')}<br>
            <strong>💰 Tarif :</strong> ${rental.pricePerHour}€/heure
        </div>
        
        <p style="text-align: center;">
            <a href="${config.frontendUrl}/rental/${rental.id}" class="button">Voir ma location</a>
        </p>
    `, 'Location démarrée - ScootRent'),

    // Rental ended
    rentalEnded: (username, rental) => templates.baseLayout(`
        <h2>Location terminée 🎉</h2>
        <p>Bonjour ${username},</p>
        <p>Merci d'avoir utilisé ScootRent !</p>
        
        <div class="stats">
            <div class="stat">
                <div class="stat-value">${rental.duration} min</div>
                <div class="stat-label">Durée</div>
            </div>
            <div class="stat">
                <div class="stat-value">${rental.distance || '?'} km</div>
                <div class="stat-label">Distance</div>
            </div>
            <div class="stat">
                <div class="stat-value">${rental.cost}€</div>
                <div class="stat-label">Coût total</div>
            </div>
        </div>
        
        <div class="success-box">
            <strong>🌱 Impact écologique :</strong><br>
            Vous avez économisé environ ${rental.co2Saved || '?'}g de CO2 !
        </div>
        
        <hr>
        <p style="text-align: center;">Qu'avez-vous pensé de votre trajet ?</p>
        <p style="text-align: center;">
            <a href="${config.frontendUrl}/review/${rental.id}" class="button">⭐ Laisser un avis</a>
        </p>
    `, 'Location terminée - ScootRent'),

    // Review received
    reviewReceived: (username, review) => templates.baseLayout(`
        <h2>Nouvel avis reçu ⭐</h2>
        <p>Bonjour ${username},</p>
        <p>Vous avez reçu un nouvel avis de <strong>${review.authorName}</strong> :</p>
        
        <div class="info-box">
            <div style="font-size: 24px; margin-bottom: 10px;">
                ${'⭐'.repeat(review.rating)}${'☆'.repeat(5 - review.rating)}
            </div>
            <p style="font-style: italic;">"${review.comment || 'Aucun commentaire'}"</p>
        </div>
        
        <p style="text-align: center;">
            <a href="${config.frontendUrl}/profile/reviews" class="button">Voir tous mes avis</a>
        </p>
    `, 'Nouvel avis reçu - ScootRent'),

    // Support ticket update
    supportTicketUpdate: (username, ticket) => templates.baseLayout(`
        <h2>Mise à jour de votre ticket 📬</h2>
        <p>Bonjour ${username},</p>
        <p>Votre ticket de support a été mis à jour :</p>
        
        <div class="info-box">
            <strong>Ticket #${ticket.ticketNumber}</strong><br>
            <strong>Sujet :</strong> ${ticket.subject}<br>
            <strong>Statut :</strong> ${ticket.status}
        </div>
        
        <p style="text-align: center;">
            <a href="${config.frontendUrl}/support/tickets/${ticket.id}" class="button">Voir le ticket</a>
        </p>
    `, 'Mise à jour ticket - ScootRent'),

    // Account suspended
    accountSuspended: (username, reason) => templates.baseLayout(`
        <h2>Compte suspendu ⚠️</h2>
        <p>Bonjour ${username},</p>
        
        <div class="warning-box">
            <strong>Votre compte a été suspendu.</strong><br>
            Raison : ${reason || 'Non spécifiée'}
        </div>
        
        <p>Si vous pensez qu'il s'agit d'une erreur, veuillez contacter notre support :</p>
        <p style="text-align: center;">
            <a href="mailto:${config.supportEmail}" class="button">Contacter le support</a>
        </p>
    `, 'Compte suspendu - ScootRent'),

    // Welcome email
    welcome: (username) => templates.baseLayout(`
        <h2>Bienvenue sur ScootRent ! 🎉</h2>
        <p>Bonjour ${username},</p>
        <p>Votre compte a été vérifié avec succès. Vous êtes maintenant prêt à découvrir la mobilité électrique !</p>
        
        <div class="stats">
            <div class="stat">
                <div class="stat-value">🛴</div>
                <div class="stat-label">+500 trottinettes</div>
            </div>
            <div class="stat">
                <div class="stat-value">📍</div>
                <div class="stat-label">Partout en ville</div>
            </div>
            <div class="stat">
                <div class="stat-value">💰</div>
                <div class="stat-label">Prix imbattables</div>
            </div>
        </div>
        
        <div class="success-box">
            <strong>🎁 Cadeau de bienvenue !</strong><br>
            Utilisez le code <strong>BIENVENUE10</strong> pour obtenir 10% de réduction sur votre première location !
        </div>
        
        <p style="text-align: center;">
            <a href="${config.frontendUrl}/scooters" class="button">🛴 Commencer maintenant</a>
        </p>
    `, 'Bienvenue sur ScootRent'),

    // 2FA enabled
    twoFactorEnabled: (username) => templates.baseLayout(`
        <h2>Double authentification activée 🔒</h2>
        <p>Bonjour ${username},</p>
        
        <div class="success-box">
            <strong>La double authentification (2FA) a été activée sur votre compte.</strong><br>
            Votre compte est maintenant plus sécurisé !
        </div>
        
        <div class="warning-box">
            <strong>Important :</strong> Conservez vos codes de secours en lieu sûr. Vous en aurez besoin si vous perdez l'accès à votre application d'authentification.
        </div>
    `, '2FA activée - ScootRent')
};

// ==================== EMAIL SERVICE ====================

class EmailService {
    // Send generic email
    static async send(to, subject, html) {
        try {
            const mailOptions = {
                from: `"${config.from.name}" <${config.from.email}>`,
                to,
                subject,
                html
            };
            
            const info = await transporter.sendMail(mailOptions);
            console.log(`📧 Email envoyé à ${to}: ${info.messageId}`);
            return { success: true, messageId: info.messageId };
        } catch (error) {
            console.error(`❌ Erreur envoi email à ${to}:`, error.message);
            return { success: false, error: error.message };
        }
    }
    
    // Verification email
    static async sendVerificationEmail(email, token, username = 'Utilisateur') {
        return this.send(
            email,
            '✉️ Vérifiez votre adresse email - ScootRent',
            templates.verification(username, token)
        );
    }
    
    // Password reset email
    static async sendPasswordResetEmail(email, token, username = 'Utilisateur') {
        return this.send(
            email,
            '🔐 Réinitialisation de mot de passe - ScootRent',
            templates.passwordReset(username, token)
        );
    }
    
    // Password changed notification
    static async sendPasswordChangedEmail(email, username = 'Utilisateur') {
        return this.send(
            email,
            '✅ Mot de passe modifié - ScootRent',
            templates.passwordChanged(username)
        );
    }
    
    // Login alert
    static async sendLoginAlert(email, username, deviceInfo, location) {
        return this.send(
            email,
            '🔔 Nouvelle connexion détectée - ScootRent',
            templates.loginAlert(username, deviceInfo, location)
        );
    }
    
    // Rental started
    static async sendRentalStarted(email, username, rental) {
        return this.send(
            email,
            '🛴 Location démarrée - ScootRent',
            templates.rentalStarted(username, rental)
        );
    }
    
    // Rental ended
    static async sendRentalEnded(email, username, rental) {
        return this.send(
            email,
            '🎉 Location terminée - ScootRent',
            templates.rentalEnded(username, rental)
        );
    }
    
    // Review received
    static async sendReviewReceived(email, username, review) {
        return this.send(
            email,
            '⭐ Nouvel avis reçu - ScootRent',
            templates.reviewReceived(username, review)
        );
    }
    
    // Support ticket update
    static async sendSupportTicketUpdate(email, username, ticket) {
        return this.send(
            email,
            `📬 Mise à jour ticket #${ticket.ticketNumber} - ScootRent`,
            templates.supportTicketUpdate(username, ticket)
        );
    }
    
    // Account suspended
    static async sendAccountSuspended(email, username, reason) {
        return this.send(
            email,
            '⚠️ Compte suspendu - ScootRent',
            templates.accountSuspended(username, reason)
        );
    }
    
    // Welcome email
    static async sendWelcomeEmail(email, username) {
        return this.send(
            email,
            '🎉 Bienvenue sur ScootRent !',
            templates.welcome(username)
        );
    }
    
    // 2FA enabled
    static async send2FAEnabled(email, username) {
        return this.send(
            email,
            '🔒 Double authentification activée - ScootRent',
            templates.twoFactorEnabled(username)
        );
    }
}

module.exports = EmailService;
