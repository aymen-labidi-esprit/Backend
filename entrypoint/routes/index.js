var express = require("express");
var router = express.Router();
const axios = require("axios");

const DISCOVERY_BASE_URL = process.env.DISCOVERY_URL || "http://localhost:4000";
const DISCOVERY_URL = `${String(DISCOVERY_BASE_URL).replace(/\/+$/, "")}/services`;

function getRequestProto(req) {
  const forwardedProto = req.get("x-forwarded-proto");
  return String(forwardedProto || req.protocol || "http").split(",")[0].trim();
}

function getRequestHostname(req) {
  const forwardedHost = req.get("x-forwarded-host");
  const host = String(forwardedHost || req.get("host") || "localhost").split(",")[0].trim();

  // IPv6 hosts look like: [::1]:5050
  if (host.startsWith("[")) {
    const end = host.indexOf("]");
    if (end !== -1) return host.slice(0, end + 1);
    return host;
  }

  return host.split(":")[0];
}

function getPublicBaseForPort(req, port) {
  const proto = getRequestProto(req);
  const hostname = getRequestHostname(req);
  const numericPort = Number(port);
  const isStandardPort = (proto === "http" && numericPort === 80) || (proto === "https" && numericPort === 443);
  return isStandardPort ? `${proto}://${hostname}` : `${proto}://${hostname}:${numericPort}`;
}

function getPublicGatewayBase(req, gatewayPort) {
  const configured = process.env.PUBLIC_GATEWAY_URL;
  if (configured) return String(configured).replace(/\/+$/, "");
  return getPublicBaseForPort(req, gatewayPort);
}

function normalizeDocsUrl(swaggerUrl) {
  if (!swaggerUrl) return null;

  // Ensure /docs and /api-docs have a trailing slash so Swagger assets resolve correctly.
  try {
    const url = new URL(swaggerUrl);
    if ((url.pathname.endsWith("/docs") || url.pathname.endsWith("/api-docs")) && !url.pathname.endsWith("/docs/") && !url.pathname.endsWith("/api-docs/")) {
      url.pathname = `${url.pathname}/`;
    }
    return url.toString();
  } catch {
    if ((swaggerUrl.endsWith("/docs") || swaggerUrl.endsWith("/api-docs")) && !swaggerUrl.endsWith("/docs/") && !swaggerUrl.endsWith("/api-docs/")) {
      return `${swaggerUrl}/`;
    }
    return swaggerUrl;
  }
}

function toPublicGatewayUrl(swaggerUrl, gatewayBase) {
  if (!swaggerUrl) return null;

  const publicOrigin = new URL(gatewayBase).origin;

  // If discovery returns docker-internal hosts (e.g. http://gateway:3000),
  // rewrite them to the public gateway origin so links work from the browser.
  try {
    const url = new URL(swaggerUrl);
    return `${publicOrigin}${url.pathname}${url.search}${url.hash}`;
  } catch {
    if (swaggerUrl.startsWith("/")) return `${publicOrigin}${swaggerUrl}`;
    return swaggerUrl;
  }
}

/* GET home page. */
router.get("/", async function (req, res) {
  try {
    // Get process management data from app.js
    const serviceData = req.app.getServiceData();
    const { processes, discoveredServices, servicesConfig, discoverySocket } = serviceData;
    const gatewayBase = getPublicGatewayBase(req, servicesConfig.gateway?.port || 3000);

    // Fetch from discovery service as backup
    let discoveredFromAPI = [];
    try {
      const response = await axios.get(DISCOVERY_URL, { timeout: 2000 });
      discoveredFromAPI = Array.isArray(response.data) ? response.data : [];
    } catch (e) {
      console.log('Discovery API not available, using Socket.io data');
    }

    // Merge discovered services with local process management
    const allDiscovered = discoveredServices.length > 0 ? discoveredServices : discoveredFromAPI;

    // Show ALL services including gateway and discovery
    const hidden = new Set([]); // Show all services

    // Build services list from servicesConfig
    const services = Object.keys(servicesConfig)
      .filter((name) => !hidden.has(name))
      .map((name) => {
        const config = servicesConfig[name];
        let status = 'STOPPED';
        let isRunning = !!processes[name];

        // Special handling for discovery service
        if (name === 'discovery') {
          if (discoverySocket.connected) {
            status = 'UP';
            isRunning = true;
          } else if (isRunning) {
            status = 'STARTING';
          }
        } else {
          // Check if service is discovered and UP
          const discovered = allDiscovered.find(s => s.name === name);
          if (discovered && discovered.status === 'UP') {
            status = 'UP';
            isRunning = true;
          } else if (isRunning) {
            status = 'STARTING';
          }
        }

        // Custom display names
        let displayName = name;
        if (name === "gateway") displayName = "Gateway";
        if (name === "discovery") displayName = "Discovery";
        if (name === "user-service") displayName = "Gestion User";
        if (name === "trotinette-service") displayName = "Trotinettes";
        if (name === "reservation-service") displayName = "Réservations";
        if (name === "maintenance-service") displayName = "Maintenance";
        if (name === "events-service") displayName = "Événements";
        if (name === "warehouse-service") displayName = "Entrepôts";

        // Construct URLs
        let serviceUrl, swaggerUrl;

        if (name === 'gateway') {
          // Gateway has direct URL
          serviceUrl = `${gatewayBase}/`;
          swaggerUrl = null; // Gateway has no Swagger
        } else if (name === 'discovery') {
          // Discovery has direct URL
          serviceUrl = `${getPublicBaseForPort(req, config.port)}/`;
          swaggerUrl = null; // Discovery has no Swagger
        } else {
          // All microservices go through gateway
          serviceUrl = `${gatewayBase}/service/${name}/`;

          // Use swaggerUrl from discovery service (already has gateway URL)
          const discovered = allDiscovered.find(s => s.name === name);
          swaggerUrl = discovered?.swaggerUrl || `${gatewayBase}/service/${name}/docs/`;
          swaggerUrl = normalizeDocsUrl(toPublicGatewayUrl(swaggerUrl, gatewayBase));
        }

        const swaggerLabel = name === "user-service" ? "Swagger (Gestion User)" : "Open Docs";

        return {
          name,
          displayName,
          serviceUrl,
          swaggerUrl,
          swaggerLabel,
          port: config.port,
          status,
          isRunning
        };
      });

    res.render("index", {
      title: "Microservices Dashboard",
      services: services,
      gatewayBase: gatewayBase,
    });
  } catch (error) {
    console.error("Erreur lors de la récupération des services :", error.message);
    res.render("index", {
      title: "Microservices Dashboard",
      gatewayBase: gatewayBase,
      services: [],
      error: "Impossible de récupérer la liste des services",
    });
  }
});

// API endpoint for React app
router.get("/api/services", async function (req, res) {
  try {
    const serviceData = req.app.getServiceData();
    const { processes, discoveredServices, servicesConfig, discoverySocket } = serviceData;
    const gatewayBase = getPublicGatewayBase(req, servicesConfig.gateway?.port || 3000);

    let discoveredFromAPI = [];
    try {
      const response = await axios.get(DISCOVERY_URL, { timeout: 2000 });
      discoveredFromAPI = Array.isArray(response.data) ? response.data : [];
    } catch (e) {
      console.log('Discovery API not available, using Socket.io data');
    }

    const allDiscovered = discoveredServices.length > 0 ? discoveredServices : discoveredFromAPI;

    // Show ALL services including gateway and discovery
    const hidden = new Set([]); // Show all services

    const services = Object.keys(servicesConfig)
      .filter((name) => !hidden.has(name))
      .map((name) => {
        const config = servicesConfig[name];
        let status = 'STOPPED';
        let isRunning = !!processes[name];

        if (name === 'discovery') {
          if (discoverySocket.connected) {
            status = 'UP';
            isRunning = true;
          } else if (isRunning) {
            status = 'STARTING';
          }
        } else {
          const discovered = allDiscovered.find(s => s.name === name);
          if (discovered && discovered.status === 'UP') {
            status = 'UP';
            isRunning = true;
          } else if (isRunning) {
            status = 'STARTING';
          }
        }

        // Custom display names
        let displayName = name;
        if (name === "gateway") displayName = "Gateway";
        if (name === "discovery") displayName = "Discovery";
        if (name === "user-service") displayName = "Gestion User";
        if (name === "trotinette-service") displayName = "Trotinettes";
        if (name === "reservation-service") displayName = "Réservations";
        if (name === "maintenance-service") displayName = "Maintenance";
        if (name === "events-service") displayName = "Événements";
        if (name === "warehouse-service") displayName = "Entrepôts";

        // Construct URLs
        let serviceUrl, swaggerUrl;

        if (name === 'gateway') {
          // Gateway has direct URL
          serviceUrl = `${gatewayBase}/`;
          swaggerUrl = null; // Gateway has no Swagger
        } else if (name === 'discovery') {
          // Discovery has direct URL
          serviceUrl = `${getPublicBaseForPort(req, config.port)}/`;
          swaggerUrl = null; // Discovery has no Swagger
        } else {
          // All microservices go through gateway
          serviceUrl = `${gatewayBase}/service/${name}/`;

          // Use swaggerUrl from discovery service (already has gateway URL)
          const discovered = allDiscovered.find(s => s.name === name);
          swaggerUrl = discovered?.swaggerUrl || `${gatewayBase}/service/${name}/docs/`;
          swaggerUrl = normalizeDocsUrl(toPublicGatewayUrl(swaggerUrl, gatewayBase));
        }

        const swaggerLabel = name === "user-service" ? "Swagger (Gestion User)" : "Open Docs";

        return {
          name,
          displayName,
          serviceUrl,
          swaggerUrl,
          swaggerLabel,
          port: config.port,
          status,
          isRunning
        };
      });

    res.json({
      success: true,
      services,
      gatewayBase
    });
  } catch (error) {
    console.error("Erreur lors de la récupération des services :", error.message);
    res.status(500).json({
      success: false,
      error: "Impossible de récupérer la liste des services",
      services: []
    });
  }
});

module.exports = router;
