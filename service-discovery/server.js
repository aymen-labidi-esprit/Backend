const express = require('express');
const http = require('http');
const { Server } = require("socket.io");
const nodemailer = require('nodemailer');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const port = process.env.PORT || 4000;
const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

// Email Configuration (Mock Ethereal or similar for dev, user needs to configure)
const transporter = nodemailer.createTransport({
    host: 'smtp.ethereal.email',
    port: 587,
    auth: {
        user: 'user@ethereal.email', // Replace with real config
        pass: 'pass' // Replace with real config
    }
});

let notificationsEnabled = true;
let adminEmail = 'admin@example.com';
const serviceEmails = {}; // Map: serviceName -> email

const sendAlert = (serviceName, error) => {
    if (!notificationsEnabled) {
        console.log(`Alert suppressed for ${serviceName} (Notifications Disabled)`);
        return;
    }

    const recipient = serviceEmails[serviceName] || adminEmail;

    const mailOptions = {
        from: '"Service Discovery" <alert@microservices.local>',
        to: recipient,
        subject: `ALERT: ${serviceName} is DOWN`,
        text: `Service ${serviceName} has stopped responding.\nError: ${error || 'Unknown'}`
    };

    transporter.sendMail(mailOptions, (error, info) => {
        if (error) {
            return console.log(`Error sending email to ${recipient}: ${error}`);
        }
        console.log(`Alert email sent to ${recipient}: ${info.messageId}`);
    });
};

let services = [];

// API to toggle notifications & Configure Emails
app.post('/api/notifications', (req, res) => {
    const { enabled, admin, services } = req.body;

    if (typeof enabled === 'boolean') {
        notificationsEnabled = enabled;
        console.log(`Notifications set to: ${notificationsEnabled}`);
    }

    if (admin) {
        adminEmail = admin;
        console.log(`Admin email set to: ${adminEmail}`);
    }

    if (services && typeof services === 'object') {
        Object.assign(serviceEmails, services);
        console.log('Service emails updated:', serviceEmails);
    }

    res.json({
        status: 'ok',
        enabled: notificationsEnabled,
        adminEmail,
        serviceEmails
    });
});

app.get('/api/notifications', (req, res) => {
    res.json({
        enabled: notificationsEnabled,
        adminEmail,
        serviceEmails
    });
});

// Socket.io Logic
io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);

    // Microservice registering via socket
    socket.on('register', (serviceData) => {
        const { name, port } = serviceData;

        // Remove existing if any
        services = services.filter(s => s.name !== name);

        const newService = {
            ...serviceData,
            status: 'UP',
            lastSeen: Date.now(),
            socketId: socket.id
        };

        services.push(newService);
        console.log(`Service registered via socket: ${name} on port ${port}`);
        io.emit('services_update', services); // Broadcast to dashboard
    });

    // Heartbeat from microservice
    socket.on('heartbeat', (data) => {
        const service = services.find(s => s.name === data.name);
        if (service) {
            service.lastSeen = Date.now();
            service.status = 'UP';
            io.emit('services_update', services);
        }
    });

    socket.on('disconnect', () => {
        // Find service associated with this socket
        const service = services.find(s => s.socketId === socket.id);
        if (service) {
            console.log(`Service disconnected: ${service.name}`);
            service.status = 'DOWN';
            sendAlert(service.name, 'Socket disconnected');
            io.emit('services_update', services);
        }
    });
});

// Legacy REST Endpoint (kept for compatibility if needed, but Dashboard uses Sockets)
app.get('/services', (req, res) => {
    res.json(services);
});

app.post('/register', (req, res) => {
    // Legacy HTTP register support
    const { name, address, port, description, swaggerUrl, version, healthUrl } = req.body;
    services = services.filter(s => s.name !== name);
    services.push({
        name, address, port, description, swaggerUrl, version, healthUrl,
        status: 'UP',
        lastSeen: Date.now(),
        type: 'http' // Mark as HTTP registered
    });
    io.emit('services_update', services);
    res.json({ message: 'Registered' });
});

// Prune stale services (optional if relying purely on sockets, but good for HTTP ones)
setInterval(() => {
    const now = Date.now();
    let changed = false;
    services.forEach(s => {
        if (now - s.lastSeen > 15000 && s.status === 'UP') {
            s.status = 'DOWN';
            changed = true;
            sendAlert(s.name, 'Heartbeat timeout');
        }
    });
    if (changed) io.emit('services_update', services);
}, 5000);

server.listen(port, () => {
    console.log(`Discovery running: http://localhost:${port}`);
});

// Simple healthcheck for Docker
app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'discovery', port });
});
