const swaggerUI = require("swagger-ui-express");
const swaggerJsdoc = require("swagger-jsdoc");

const options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "API Documentation",
      version: "1.0.0",
      description: "Documentation de l'API Reservation Scooter",
    },
    servers: [
      {
        url: "/service/reservation-service/api",
        description: "API Gateway",
      },
    ],
  },
  apis: ["./routes/*.js"], // Swagger va documenter TOUTES tes routes ici
};

const specs = swaggerJsdoc(options);

function swaggerDocs(app) {
  app.use("/docs", swaggerUI.serve, swaggerUI.setup(specs));
}

module.exports = swaggerDocs;
