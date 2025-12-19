const yup = require('yup');

const validate = async (req, res, next) => {
  try {
    const schema = yup.object().shape({
      nom: yup.string().required(),
      type: yup.string().required(),
      etat: yup.string().oneOf(['fonctionnel', 'defectueux']).required(),
      quantite: yup.number().min(0).required(),
      prix: yup.number().min(0).required(),
      dateAjout: yup.date().notRequired()
    });

    await schema.validate(req.body);
    next();
  } catch (error) {
    res.status(400).send(error);
  }
};

module.exports = { validate };
