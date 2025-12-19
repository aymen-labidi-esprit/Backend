const express = require('express');
const axios = require('axios');
const querystring = require('querystring');
const { createProxyMiddleware } = require('http-proxy-middleware');
const app = express();

const port = process.env.PORT || 3000;
const SERVICE_HOST = process.env.SERVICE_HOST || 'http://gateway';
// Adresse du serveur de découverte qui retourne une liste de services disponibles
const discoveryBaseUrl = process.env.DISCOVERY_URL || 'http://service-discovery:4000';
const discoveryServerUrl = `${discoveryBaseUrl}/services`;

// Middleware pour analyser le JSON dans le corps de la requête
app.use(express.json());

// Normaliser les URLs Swagger pour éviter les redirections qui perdent le préfixe gateway
app.use((req, _res, next) => {
    const match = req.path.match(/^\/service\/[^/]+\/(docs|api-docs)$/);
    if (match && !req.path.endsWith('/')) {
        const [pathOnly, query] = req.url.split('?', 2);
        const normalizedPath = `${pathOnly}/`;
        req.url = query ? `${normalizedPath}?${query}` : normalizedPath;
    }
    next();
});

// Helpers to keep Swagger asset URLs working even if the base prefix is missing
const swaggerAssetNames = new Set([
    '/swagger-ui.css',
    '/swagger-ui-bundle.js',
    '/swagger-ui-standalone-preset.js',
    '/swagger-ui-init.js',
    '/favicon-16x16.png',
    '/favicon-32x32.png',
    '/oauth2-redirect.html',
]);

function isBareSwaggerAsset(pathname) {
    // Only match when the path is exactly an asset (no /docs prefix)
    return swaggerAssetNames.has(pathname);
}

function getSwaggerBasePath(service, serviceName) {
    if (service && service.swaggerUrl) {
        try {
            const url = new URL(service.swaggerUrl);
            const gatewayPrefix = `/service/${serviceName}`;
            if (url.pathname.startsWith(gatewayPrefix)) {
                const sub = url.pathname.slice(gatewayPrefix.length);
                return sub || '/';
            }
            return url.pathname || '/docs';
        } catch (err) {
            console.warn('Could not parse swaggerUrl:', service.swaggerUrl, err.message);
        }
    }
    return '/docs';
}

// Re-stream body to target when it has already been consumed by body parsers
function restreamBody(proxyReq, req) {
    if (!req.body || !Object.keys(req.body).length) return;

    const contentType = proxyReq.getHeader('content-type') || '';
    let bodyData;

    if (contentType.includes('application/json')) {
        bodyData = JSON.stringify(req.body);
    } else if (contentType.includes('application/x-www-form-urlencoded')) {
        bodyData = querystring.stringify(req.body);
    }

    if (bodyData) {
        proxyReq.setHeader('content-length', Buffer.byteLength(bodyData));
        proxyReq.write(bodyData);
    }
}

// Register direct gateway routes BEFORE the proxy middleware
app.get('/health', (_req, res) => {
    res.json({ status: 'ok', gateway: true, port });
});

// List all registered services with links
app.get('/services', async (req, res) => {
    try {
        const response = await axios.get(discoveryServerUrl, { timeout: 2000 });
        const services = Array.isArray(response.data) ? response.data : [];
        const configuredPublicGateway = process.env.PUBLIC_GATEWAY_URL;
        const publicGatewayBase = configuredPublicGateway
            ? String(configuredPublicGateway).replace(/\/+$/, '')
            : (() => {
                const forwardedProto = req.get('x-forwarded-proto');
                const proto = String(forwardedProto || req.protocol || 'http').split(',')[0].trim();
                const forwardedHost = req.get('x-forwarded-host');
                const host = String(forwardedHost || req.get('host') || `localhost:${port}`).split(',')[0].trim();
                return `${proto}://${host}`;
            })();

        const toPublicGatewayUrl = (maybeUrl) => {
            if (!maybeUrl) return null;
            try {
                const url = new URL(maybeUrl);
                // Keep the path, rewrite the host so links work from the browser.
                return `${publicGatewayBase}${url.pathname}${url.search}${url.hash}`;
            } catch (_err) {
                if (typeof maybeUrl === 'string' && maybeUrl.startsWith('/')) {
                    return `${publicGatewayBase}${maybeUrl}`;
                }
                return maybeUrl;
            }
        };

        const normalizeDocsUrl = (maybeUrl) => {
            if (!maybeUrl) return null;
            try {
                const url = new URL(maybeUrl);
                if ((url.pathname.endsWith('/docs') || url.pathname.endsWith('/api-docs')) && !url.pathname.endsWith('/docs/') && !url.pathname.endsWith('/api-docs/')) {
                    url.pathname = `${url.pathname}/`;
                }
                return url.toString();
            } catch (_err) {
                if ((maybeUrl.endsWith('/docs') || maybeUrl.endsWith('/api-docs')) && !maybeUrl.endsWith('/docs/') && !maybeUrl.endsWith('/api-docs/')) {
                    return `${maybeUrl}/`;
                }
                return maybeUrl;
            }
        };

        const servicesWithLinks = services.map(service => ({
            name: service.name,
            status: service.status,
            port: service.port,
            version: service.version,
            description: service.description,
            urls: {
                direct: `${service.address}:${service.port}`,
                viaGateway: service.name === 'gateway' || service.name === 'discovery'
                    ? null
                    : `${publicGatewayBase}/service/${service.name}/`,
                health: service.healthUrl,
                swagger: normalizeDocsUrl(toPublicGatewayUrl(service.swaggerUrl))
            }
        }));

        res.json({
            gateway: publicGatewayBase,
            totalServices: servicesWithLinks.length,
            services: servicesWithLinks
        });
    } catch (error) {
        console.error('Error fetching services:', error.message);
        res.status(500).json({
            error: 'Could not fetch services from discovery',
            message: error.message
        });
    }
});

// Middleware pour définir la cible en fonction de la route
// Only run this middleware for /service/* paths
app.use('/service', async (req, res, next) => {
    try {
        // Une requête HTTP est envoyée au serveur de découverte pour récupérer la liste des services disponibles
        const response = await axios.get(discoveryServerUrl);

        // contient les données renvoyées par le serveur de découverte.
        const services = response.data;

        // Extraire le nom du service de l'URL (le segment après /service/)
        // ex: /service/user-service/foo -> user-service
        // Note: req.path now starts with /user-service (the /service prefix is removed by Express)
        const pathParts = req.path.split('/');
        // pathParts[0] is empty, pathParts[1] is serviceName
        const serviceName = pathParts[1];

        if (!serviceName) {
            return res.status(400).send({ message: 'Nom de service manquant dans l\'URL' });
        }

        // Trouver le service correspondant
        req.targetService = services.find(service => service.name === serviceName);
        console.log('target service:', req.targetService);

        if (req.targetService) {
            //Si le service est trouvé, son URL complète est construite (adresse + port) et ajoutée à req.
            req.targetServiceUrl = `${req.targetService.address}:${req.targetService.port}`;
            // Stocker le nom du service pour pouvoir le retirer de l'URL lors du proxy
            req.serviceName = serviceName;
            next();
        } else {
            //Sinon, une erreur 404 est retournée.
            res.status(404).send({ message: 'Microservice introuvable' });
        }
    } catch (error) {
        console.error('Erreur Gateway:', error.message);
        //En cas d'erreur de communication avec le serveur de découverte, une erreur 500 est renvoyée.
        res.status(500).send({ message: 'Erreur de communication avec le serveur de découverte' });
    }
});

// Rediriger les requêtes vers le microservice cible
app.use((req, res, next) => {
    if (!req.targetServiceUrl) {
        return next();
    }

    // Retirer le préfixe /service/:serviceName de l'URL
    // ex: /service/user-service/test -> /test
    const prefix = `/service/${req.serviceName}`;

    const rewriteLocationHeader = (location) => {
        // Relative redirect (/docs/) -> keep gateway prefix
        if (location.startsWith('/')) {
            return `${prefix}${location}`;
        }

        // Relative path without leading slash (docs/ or ./docs/)
        if (!location.startsWith('http://') && !location.startsWith('https://')) {
            const cleaned = location.startsWith('./') ? location.slice(2) : location;
            return `${prefix}/${cleaned}`.replace(/\/{2,}/g, '/');
        }

        // Absolute URL pointing to the target service host -> rewrite to gateway URL
        try {
            const targetUrl = new URL(location);
            const serviceUrl = new URL(req.targetServiceUrl);
            if (targetUrl.host === serviceUrl.host) {
                return `${prefix}${targetUrl.pathname}${targetUrl.search}${targetUrl.hash}`;
            }
        } catch (err) {
            console.warn('  <- Could not parse redirect location:', location, err.message);
        }

        return location;
    };

    console.log(`Gateway: Proxying ${req.method} ${req.originalUrl} -> ${req.targetServiceUrl}`);

    // Use http-proxy-middleware for proper proxying
    const proxy = createProxyMiddleware({
        target: req.targetServiceUrl,
        changeOrigin: true,
        pathRewrite: (path) => {
            // Remove /service/:serviceName prefix
            const stripped = path.replace(prefix, '') || '/';

            // If someone requests swagger-ui assets without the docs/api-docs prefix,
            // rewrite them to the correct swagger base path for the service.
            if (isBareSwaggerAsset(stripped)) {
                const swaggerBase = getSwaggerBasePath(req.targetService, req.serviceName);
                const rewritten = `${swaggerBase}/${stripped}`.replace(/\/{2,}/g, '/');
                console.log(`  -> Normalized swagger asset path: ${path} -> ${rewritten}`);
                return rewritten;
            }

            return stripped;
        },
        on: {
            proxyReq: (proxyReq, proxyReqReq) => {
                // Log the proxy request
                const targetPath = proxyReqReq.originalUrl.replace(prefix, '') || '/';
                console.log(`  -> Forwarding to: ${req.targetServiceUrl}${targetPath}`);
                restreamBody(proxyReq, proxyReqReq);
            },
            proxyRes: (proxyRes, _req, _res) => {
                // Rewrite redirect location headers
                if (proxyRes.headers.location) {
                    const location = proxyRes.headers.location;
                    console.log(`  <- Original location header: ${location}`);
                    const newLocation = rewriteLocationHeader(location);
                    if (newLocation !== location) {
                        proxyRes.headers.location = newLocation;
                        console.log(`  <- Rewritten location header: ${newLocation}`);
                    }
                }
                // Log response
                console.log(`  <- Response: ${proxyRes.statusCode} ${proxyRes.statusMessage}`);
            },
            error: (err, _req, errorRes) => {
                console.error('Proxy Error:', err.message);
                errorRes.status(500).send({
                    message: 'Erreur lors de la communication avec le microservice',
                    error: err.message
                });
            }
        },
        logger: console
    });

    proxy(req, res, next);
});

// Lancer la passerelle
const server = app.listen(port, () => {
    console.log(`Gateway running: http://localhost:${port}`);
});

// --- Socket.io Registration ---
const io = require('socket.io-client');
const socket = io(discoveryBaseUrl, {
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
});

socket.on('connect', () => {
    console.log('Connected to Discovery Service');
    registerService();
});

function registerService() {
    const serviceInfo = {
        name: 'gateway',
        address: SERVICE_HOST,
        port: port,
    };
    socket.emit('register', serviceInfo);
}

// Periodic heartbeat
setInterval(() => {
    if (socket.connected) {
        socket.emit('heartbeat', { name: 'gateway' });
    }
}, 5000);
