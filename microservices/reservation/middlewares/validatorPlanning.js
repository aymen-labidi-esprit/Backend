const yup = require("yup");

const timeSlotSchema = yup.object().shape({
  start: yup.object({
    hour: yup.number().required().min(0).max(23),
    minute: yup.number().required().min(0).max(59)
  }).required(),
  
  end: yup.object({
    hour: yup.number().required().min(0).max(23),
    minute: yup.number().required().min(0).max(59)
  }).required().test(
    'is-after-start',
    "L'heure de fin doit être après l'heure de début",
    function(end) {
      const { start } = this.parent;
      const startMinutes = start.hour * 60 + start.minute;
      const endMinutes = end.hour * 60 + end.minute;
      return endMinutes > startMinutes;
    }
  )
});

const validateAddPlanning = async (req, res, next) => {
  try {
    const schema = yup.object().shape({
      date: yup
        .string()
        .matches(
          /^\d{4}-\d{2}-\d{2}$/,
          "La date doit être au format YYYY-MM-DD (ex: 2025-12-01)"
        )
        .required("La date est requise")
        .test(
          'is-future-date',
          'La date ne peut pas être dans le passé',
          function(value) {
            const today = new Date();
            today.setHours(0, 0, 0, 0); // Réinitialiser l'heure à minuit pour la comparaison
            const inputDate = new Date(value);
            return inputDate >= today;
          }
        ),
      totalScooters: yup
        .number()
        .required("Le nombre total de scooters est requis")
        .min(1, "Doit avoir au moins 1 scooter"),
      timeSlots: yup
        .array()
        .of(timeSlotSchema)
        .required("Au moins un créneau horaire est requis")
        .min(1, "Au moins un créneau horaire est requis")
    });

    await schema.validate(req.body, { abortEarly: false });
    next();
  } catch (error) {
    console.error('Erreur de validation:', error);
    return res.status(400).json({ 
      success: false,
      errors: error.errors || [error.message] 
    });
  }
};

module.exports = { validateAddPlanning };