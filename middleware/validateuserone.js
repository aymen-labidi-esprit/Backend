const yup = require('yup');

const validate = async (req, res, next) => {
    try {
        const schema = yup.object().shape({
            username: yup.string().matches(/^[A-Z][a-z]+/).required('Le nom doit commencer par une majuscule'),
            email: yup.string().matches(/^[A-Za-z0-9]+@esprit\.tn$/).email().required("L'email @esprit.tn est obligatoire"),
            cin: yup.number().required('Le CIN est obligatoire'),
            password: yup.string().min(6, 'Le mot de passe doit contenir au moins 6 caractères').required('Mot de passe requis'),
            role: yup.string().oneOf(['utilisateur', 'admin']).default('utilisateur')
        });

        const donnees = await schema.validate(req.body, { abortEarly: false, stripUnknown: true });
        req.body = donnees;

        next();
    } catch (error) {
        res.status(400).send({ erreur: error.errors });
    }
};

module.exports = { validate };
