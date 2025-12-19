const Joi = require('joi');


const boutiqueSchema = Joi.object({
    name: Joi.string().min(3).required(),
    address: Joi.string().required(),
    
  
    location: Joi.object({
        type: Joi.string().valid('Point').required(), 
        coordinates: Joi.array().items(Joi.number()).length(2).required()
    }).required(),
    
    openingHours: Joi.string().required(),
  
    phone: Joi.string().pattern(/^\+216\d{8}$/).required().messages({
        'string.pattern.base': 'Le téléphone doit être au format tunisien +216xxxxxxxx'
    }),
    inventory: Joi.number().min(0)
});


exports.validateBoutique = (req, res, next) => {
    
    const options = {
        abortEarly: false, 
        allowUnknown: true 
    };
    
    const { error } = boutiqueSchema.validate(req.body, options);
    
    if (error) {
        
        return res.status(400).json({ error: error.details[0].message });
    }
    
    next();
};