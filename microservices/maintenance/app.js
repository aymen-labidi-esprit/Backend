require('dotenv').config();
const http = require('http');
const express = require('express');
const mongoose = require('mongoose');
const axios = require('axios');
const dbconnection = require('./config/db.json');
const swaggerUi = require('swagger-ui-express');
const swaggerDocument = require('./swagger.json');

const PORT = process.env.PORT || 3004;
const DISCOVERY_URL = process.env.DISCOVERY_URL || 'http://service-discovery:4000';
const GATEWAY_URL = process.env.GATEWAY_URL || 'http://gateway:3000';
const SERVICE_NAME = 'maintenance-service';
const SERVICE_VERSION = process.env.SERVICE_VERSION || '1.0.0';
const SERVICE_HOST = process.env.SERVICE_HOST || 'http://maintenance-service';
const SERVICE_HEARTBEAT_MS = Number(process.env.SERVICE_HEARTBEAT_MS) || 30000;
const MONGO_URI = process.env.MONGO_URI || dbconnection.url;


mongoose.connect(MONGO_URI)
  .then(() => {
    console.log("✅ Database connected");
  })
  .catch((err) => {
    console.log("❌ Database connection error:", err);
  });

const materielRouter = require('./routes/materielRoutes.js');
const maintenanceRouter = require('./routes/maintenanceRoutes.js');

const app = express();
app.use(express.json());

app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));


// Routes de base
app.use('/materiel', materielRouter);
app.use('/maintenance', maintenanceRouter);

const registerService = async () => {
  try {
    await axios.post(`${DISCOVERY_URL}/register`, {
      name: SERVICE_NAME,
      address: SERVICE_HOST,
      port: PORT,
      description: 'Maintenance et matériel',
      swaggerUrl: `${GATEWAY_URL}/service/${SERVICE_NAME}/docs`,
      version: SERVICE_VERSION,
      healthUrl: `${SERVICE_HOST}:${PORT}/health`,
    });
    console.log(`${SERVICE_NAME} enregistré auprès du service de découverte.`);
  } catch (error) {
    console.error("Erreur lors de l'enregistrement du service maintenance :", error.message);
  }
};

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: SERVICE_NAME, version: SERVICE_VERSION });
});

const server = http.createServer(app);

registerService();
setInterval(registerService, SERVICE_HEARTBEAT_MS);

server.listen(PORT, () => {
  console.log(`maintenance-service running: http://localhost:${PORT}`);
});
