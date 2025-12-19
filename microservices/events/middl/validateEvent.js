const yup = require('yup');

const validate = async (req, res, next) => {
  try {
    const schema = yup.object().shape({
      title: yup.string().required(),
      description: yup.string().max(500),
      location: yup.string().required(),
      startDate: yup.date().required(),
      endDate: yup.date().min(yup.ref('startDate')),
      capacity: yup.number().integer().min(0),
      status: yup.string().oneOf(['OPEN', 'CLOSED', 'CANCELLED']).default('OPEN')
    });

    await schema.validate(req.body, { abortEarly: false });
    next();
  } catch (error) {
    res.status(400).send(error);
  }
};

module.exports = { validate };
