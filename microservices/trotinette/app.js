// app.js

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
const axios = require('axios');
const ioClient = require('socket.io-client'); // Client for Discovery
const dbConfig = require('./config/db.json');

const PORT = process.env.PORT || 3002;
const DISCOVERY_URL = process.env.DISCOVERY_URL || 'http://service-discovery:4000';
const GATEWAY_URL = process.env.GATEWAY_URL || 'http://gateway:3000';
const SERVICE_NAME = 'trotinette-service';
const SERVICE_VERSION = process.env.SERVICE_VERSION || '1.0.0';
const SERVICE_HOST = process.env.SERVICE_HOST || 'http://trotinette-service';
const SERVICE_HEARTBEAT_MS = Number(process.env.SERVICE_HEARTBEAT_MS) || 30000;
const MONGO_URI = process.env.MONGO_URI || dbConfig.mongoURI;

const swaggerUi = require('swagger-ui-express');
const swaggerJsdoc = require('swagger-jsdoc');

// ⬇️ ROUTERS
const trottinetteRoutes = require('./router/trottinetteRoutes');
const modeleRoutes = require('./router/modeleRoutes');

// ⬇️ ON CRÉE D'ABORD L'APP
const app = express();

// ---------------- Swagger configuration ----------------
const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'API Trottinettes',
      version: '1.0.0',
      description: 'Documentation du microservice de gestion de trottinettes',
    },
    servers: [
      {
        url: `/service/${SERVICE_NAME}`,
        description: 'API Gateway',
      },
    ],
  },
  // ⬇️ ici on dit à swagger-jsdoc où chercher les commentaires @swagger
  apis: ['./router/*.js'], // tous les fichiers du dossier router
};

const swaggerSpec = swaggerJsdoc(swaggerOptions);

// Route pour afficher la doc Swagger
app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
// -------------------------------------------------------

// Middlewares globaux
app.use(cors());
app.use(express.json());

// ⬇️ pour servir les fichiers statiques (images QR) dans /public
app.use('/public', express.static(path.join(__dirname, 'public')));
console.log('Dossier static public =', path.join(__dirname, 'public'));

// Connexion MongoDB
mongoose
  .connect(MONGO_URI)
  .then(() => console.log('✅ Connecté à MongoDB'))
  .catch((err) => console.error('❌ Erreur connexion MongoDB', err));

// Route de test
app.get('/', (req, res) => {
  res.json({ message: 'Microservice trottinettes OK' });
});

// Montage des routes
// toutes les routes définies dans router/trottinetteRoutes.js
// auront le préfixe /trottinettes
app.use('/trottinettes', trottinetteRoutes);

// toutes les routes définies dans router/modeleRoutes.js
// auront le préfixe /modeles
app.use('/modeles', modeleRoutes);

// --- Service Discovery Registration via Socket ---
const discoverySocket = ioClient(DISCOVERY_URL);

discoverySocket.on('connect', () => {
  console.log('Connected to Discovery Service');
  discoverySocket.emit('register', {
    name: SERVICE_NAME,
    address: SERVICE_HOST,
    port: PORT,
    description: 'Gestion des trottinettes et modèles',
    swaggerUrl: `${GATEWAY_URL}/service/${SERVICE_NAME}/docs`,
    version: SERVICE_VERSION,
    healthUrl: `${SERVICE_HOST}:${PORT}/health`
  });
});

// Periodic Heartbeat
setInterval(() => {
  discoverySocket.emit('heartbeat', { name: SERVICE_NAME });
}, 5000);

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: SERVICE_NAME, version: SERVICE_VERSION });
});

// 404
app.use((req, res) => {
  res.status(404).json({ error: 'Route non trouvée' });
});

// Erreur globale
app.use((err, req, res, next) => {
  console.error('Erreur globale :', err);
  res.status(500).json({ error: 'Erreur serveur' });
});

app.listen(PORT, () => {
  console.log(`trotinette-service running: http://localhost:${PORT}`);
});

module.exports = app;
