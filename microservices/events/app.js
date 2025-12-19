require('dotenv').config();
const http = require('http');
const express = require('express');
const mongoose = require('mongoose');
const axios = require('axios');
const dbconnection = require('./config/db.json');
const swaggerUi = require('swagger-ui-express');
const swaggerDocument = require('./swagger.json');

const PORT = process.env.PORT || 3005;
const DISCOVERY_URL = process.env.DISCOVERY_URL || 'http://service-discovery:4000';
const GATEWAY_URL = process.env.GATEWAY_URL || 'http://gateway:3000';
const SERVICE_NAME = 'events-service';
const SERVICE_VERSION = process.env.SERVICE_VERSION || '1.0.0';
const SERVICE_HOST = process.env.SERVICE_HOST || 'http://events-service';
const SERVICE_HEARTBEAT_MS = Number(process.env.SERVICE_HEARTBEAT_MS) || 30000;
const MONGO_URI = process.env.MONGO_URI || dbconnection.url;

// Connexion à MongoDB
mongoose.connect(MONGO_URI)
  .then(() => {
    console.log("✅ Database connected");
  })
  .catch((err) => {
    console.log("❌ Database connection error:", err);
  });

const eventRouter = require('./routes/eventRoutes.js');
const participationRouter = require('./routes/participationRoutes.js');

const app = express();
app.use(express.json());

// Swagger
app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

const registerService = async () => {
  try {
    await axios.post(`${DISCOVERY_URL}/register`, {
      name: SERVICE_NAME,
      address: SERVICE_HOST,
      port: PORT,
      description: 'Gestion des événements et participations',
      swaggerUrl: `${GATEWAY_URL}/service/${SERVICE_NAME}/docs`,
      version: SERVICE_VERSION,
      healthUrl: `${SERVICE_HOST}:${PORT}/health`,
    });
    console.log(`${SERVICE_NAME} enregistré auprès du service de découverte.`);
  } catch (error) {
    console.error("Erreur lors de l'enregistrement du service events :", error.message);
  }
};

// Prefixes des microservices
app.use('/event', eventRouter);
app.use('/participation', participationRouter);

// Route simple pour tester
app.get('/', (req, res) => {
  res.send('Event microservice is running 🚀');
});

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: SERVICE_NAME, version: SERVICE_VERSION });
});

const server = http.createServer(app);

registerService();
setInterval(registerService, SERVICE_HEARTBEAT_MS);

server.listen(PORT, () => {
  console.log(`events-service running: http://localhost:${PORT}`);
});
