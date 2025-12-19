const yup = require('yup');

const validate = async (req, res, next) => {
  try {
    const schema = yup.object().shape({
      event: yup.string().required(),
      fullName: yup.string().required(),
      email: yup.string().email().required(),
      status: yup.string().oneOf(['CONFIRMED', 'CANCELLED']).default('CONFIRMED')
    });

    await schema.validate(req.body, { abortEarly: false });
    next();
  } catch (error) {
    res.status(400).send(error);
  }
};

module.exports = { validate };
