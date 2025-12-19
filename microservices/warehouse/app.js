const express = require('express');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const axios = require('axios');
const db = require('./config/db');
const YAML = require('yamljs');
const swaggerUi = require('swagger-ui-express');
const path = require('path');

dotenv.config();

const app = express();

const swaggerDocument = YAML.load(path.join(__dirname, 'swagger.yaml'));
const DISCOVERY_URL = process.env.DISCOVERY_URL || 'http://service-discovery:4000';
const GATEWAY_URL = process.env.GATEWAY_URL || 'http://gateway:3000';
const SERVICE_NAME = 'warehouse-service';
const SERVICE_VERSION = process.env.SERVICE_VERSION || '1.0.0';
const SERVICE_HOST = process.env.SERVICE_HOST || 'http://warehouse-service';
const SERVICE_HEARTBEAT_MS = Number(process.env.SERVICE_HEARTBEAT_MS) || 30000;
const PORT = process.env.PORT || 3006;


app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

app.use(express.json());


db();

const registerService = async () => {
  try {
    await axios.post(`${DISCOVERY_URL}/register`, {
      name: SERVICE_NAME,
      address: SERVICE_HOST,
      port: PORT,
      description: 'Boutiques et gestion des entrepôts',
      swaggerUrl: `${GATEWAY_URL}/service/${SERVICE_NAME}/docs`,
      version: SERVICE_VERSION,
      healthUrl: `${SERVICE_HOST}:${PORT}/health`,
    });
    console.log(`${SERVICE_NAME} enregistré auprès du service de découverte.`);
  } catch (error) {
    console.error("Erreur lors de l'enregistrement du service Warehouse :", error.message);
  }
};

registerService();
setInterval(registerService, SERVICE_HEARTBEAT_MS);


app.use('/api/boutiques', require('./routes/boutique'));
app.use('/api/warehouses', require('./routes/warehouse'));
app.use('/api/reports', require('./routes/report'));

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: SERVICE_NAME, version: SERVICE_VERSION });
});

app.listen(PORT, () => console.log(`warehouse-service running: http://localhost:${PORT}`));
