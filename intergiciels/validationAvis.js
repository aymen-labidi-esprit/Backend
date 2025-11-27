const yup = require('yup');

const avisSchema = yup.object({
    cible: yup.string().required('L\'utilisateur cible est requis').length(24, 'ID invalide'),
    note: yup.number().required('La note est requise').min(1).max(5).integer(),
    commentaire: yup.string().max(1000, 'Le commentaire ne peut pas dépasser 1000 caractères').optional()
});

const validateAvis = async (req, res, next) => {
    try {
        await avisSchema.validate(req.body, { abortEarly: false });
        next();
    } catch (error) {
        return res.status(400).json({
            statusCode: 400,
            message: 'Erreur de validation',
            details: error.errors
        });
    }
};

module.exports = validateAvis;
