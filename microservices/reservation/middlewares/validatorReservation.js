// middlewares/validatorReservation.js
const { body } = require('express-validator');
const { ObjectId } = require('mongoose').Types;
const yup = require('yup');

// Schéma de validation Yup
const reservationSchema = yup.object().shape({
  planningId: yup.string()
    .required('ID du planning requis')
    .test('is-valid-objectid', 'ID de planning invalide', value => 
      ObjectId.isValid(value) && new ObjectId(value).toString() === value
    ),
  scooterId: yup.string()
    .required('ID du scooter requis')
    .test('is-valid-objectid', 'ID de scooter invalide', value => 
      ObjectId.isValid(value) && new ObjectId(value).toString() === value
    ),
  startTime: yup.string()
    .required('Heure de début requise')
    .test('is-valid-date', 'Format de date de début invalide', (value) => {
      const date = new Date(value);
      return !isNaN(date.getTime());
    })
    .test('is-future-date', 'La réservation doit être dans le futur', (value) => {
      return new Date(value) > new Date();
    }),
  endTime: yup.string()
    .required('Heure de fin requise')
    .test('is-valid-date', 'Format de date de fin invalide', (value) => {
      const date = new Date(value);
      return !isNaN(date.getTime());
    })
    .test('is-after-start', 'La fin doit être au moins 30 minutes après le début', function(endTime) {
      const { startTime } = this.parent;
      if (!startTime) return true;
      const start = new Date(startTime);
      const end = new Date(endTime);
      const minEndTime = new Date(start);
      minEndTime.setMinutes(minEndTime.getMinutes() + 30);
      return end >= minEndTime;
    }),
  distance: yup.number()
    .required('Distance requise')
    .positive('La distance doit être positive'),
  price: yup.number()
    .required('Prix requis')
    .min(0, 'Le prix ne peut pas être négatif')
});

// Middleware de validation
exports.validateReservation = [
  body().custom(async (value, { req }) => {
    try {
      await reservationSchema.validate(req.body, { abortEarly: false });
    } catch (err) {
      throw new Error(err.errors.join(', '));
    }
  })
];