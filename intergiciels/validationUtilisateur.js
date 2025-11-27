const yup = require('yup');

const userSchema = yup.object({
    email: yup.string().email('Email invalide').required('L\'email est requis').max(255),
    password: yup.string()
        .required('Le mot de passe est requis')
        .min(8, 'Le mot de passe doit contenir au moins 8 caractères')
        .matches(/[A-Z]/, 'Le mot de passe doit contenir au moins une majuscule')
        .matches(/[0-9]/, 'Le mot de passe doit contenir au moins un chiffre')
        .matches(/[@$!%*?&]/, 'Le mot de passe doit contenir au moins un caractère spécial (@$!%*?&)'),
    username: yup.string().required('Le nom d\'utilisateur est requis').min(3).max(30),
    firstName: yup.string().max(50).optional(),
    lastName: yup.string().max(50).optional(),
    language: yup.string().oneOf(['fr', 'en'], 'Langue non supportée').optional()
});

const validateUser = async (req, res, next) => {
    try {
        await userSchema.validate(req.body, { abortEarly: false });
        next();
    } catch (error) {
        return res.status(400).json({
            statusCode: 400,
            message: 'Erreur de validation',
            details: error.errors
        });
    }
};

module.exports = validateUser;
