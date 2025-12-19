require("dotenv").config(); // Doit être une des premières lignes
const express = require("express");
const http = require("http");
const mongo = require("mongoose");
const axios = require("axios");
const dbConfig = require("./config/db.json");
const reservationRouter = require("./routes/reservationRoutes");
const planningRouter = require("./routes/planingRoutes");
const dbconnection = require("./config/db.json");
const statsRoutes = require("./routes/statsRoutes");
const swaggerDocs = require("./swagger");

const PORT = process.env.PORT || 3003;
const DISCOVERY_URL = process.env.DISCOVERY_URL || "http://service-discovery:4000";
const GATEWAY_URL = process.env.GATEWAY_URL || "http://gateway:3000";
const SERVICE_NAME = "reservation-service";
const SERVICE_VERSION = process.env.SERVICE_VERSION || "1.0.0";
const SERVICE_HOST = process.env.SERVICE_HOST || "http://reservation-service";
const SERVICE_HEARTBEAT_MS =
  Number(process.env.SERVICE_HEARTBEAT_MS) || 30000;
const MONGO_URI = process.env.MONGO_URI || dbconnection.url;

mongo
  .connect(MONGO_URI)
  .then(() => console.log("db connected"))
  .catch((err) => {
    console.error(err);
  });

const app = express();
app.use(express.json());
app.use("/api/reservation", reservationRouter);
app.use("/api/planning", planningRouter);
app.use("/api/stats", statsRoutes);

const registerService = async () => {
  try {
    await axios.post(`${DISCOVERY_URL}/register`, {
      name: SERVICE_NAME,
      address: SERVICE_HOST,
      port: PORT,
      description: "Gestion des reservations, plannings et statistiques",
      swaggerUrl: `${GATEWAY_URL}/service/${SERVICE_NAME}/docs`,
      version: SERVICE_VERSION,
      healthUrl: `${SERVICE_HOST}:${PORT}/health`,
    });
    console.log(`${SERVICE_NAME} enregistré auprès du service de découverte.`);
  } catch (error) {
    console.error(
      "Erreur lors de l'enregistrement du service reservation :",
      error.message
    );
  }
};

registerService();
setInterval(registerService, SERVICE_HEARTBEAT_MS);

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: SERVICE_NAME, version: SERVICE_VERSION });
});

const server = http.createServer(
  app,

  console.log("server run")
);
server.listen(PORT);
console.log(`reservation-service running: http://localhost:${PORT}`);
swaggerDocs(app);
