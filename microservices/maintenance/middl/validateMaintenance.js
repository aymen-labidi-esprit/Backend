const yup = require('yup');

const validate = async (req, res, next) => {
  try {
    const schema = yup.object().shape({
      materielId: yup.string().required(),
      trottinetteId: yup.string().required(),
      description: yup.string().notRequired(),
      niveauPriorite: yup.string().oneOf(['critique', 'normal']).notRequired(),
      statut: yup.string().oneOf(['en_attente', 'en_cours', 'repare']).notRequired(),
      technicien: yup.string().notRequired()
    });

    await schema.validate(req.body);
    next();
  } catch (error) {
    res.status(400).send(error);
  }
};

module.exports = { validate };
