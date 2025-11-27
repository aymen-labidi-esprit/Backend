// Mock Email Service
// In a real application, this would use nodemailer or an API like SendGrid/Mailgun

exports.sendVerificationEmail = async (email, token) => {
    const verificationLink = `http://localhost:3001/user/verify-email/${token}`;

    console.log('--------------------------------------------------');
    console.log(`[MOCK EMAIL] À: ${email}`);
    console.log(`[MOCK EMAIL] Sujet: Vérifiez votre compte`);
    console.log(`[MOCK EMAIL] Corps:`);
    console.log(`Bonjour,`);
    console.log(`Merci de vous être inscrit. Veuillez cliquer sur le lien ci-dessous pour vérifier votre email :`);
    console.log(verificationLink);
    console.log('--------------------------------------------------');

    return true;
};

exports.sendPasswordResetEmail = async (email, token) => {
    const resetLink = `http://localhost:3001/user/reset-password/${token}`;

    console.log('--------------------------------------------------');
    console.log(`[MOCK EMAIL] À: ${email}`);
    console.log(`[MOCK EMAIL] Sujet: Réinitialisation de votre mot de passe`);
    console.log(`[MOCK EMAIL] Corps:`);
    console.log(`Bonjour,`);
    console.log(`Vous avez demandé la réinitialisation de votre mot de passe. Cliquez sur le lien ci-dessous pour procéder :`);
    console.log(resetLink);
    console.log(`Ce lien est valide pour 1 heure.`);
    console.log('--------------------------------------------------');

    return true;
};
