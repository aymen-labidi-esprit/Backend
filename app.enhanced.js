/**
 * ScootRent Backend - Enhanced App.js
 * Complete Express.js application with all features
 */

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const morgan = require('morgan');
const http = require('http');
const path = require('path');

// Import socket handler
const { initializeSocket } = require('./socket/socketHandler');

// Import rate limiters
const { globalLimiter, apiSlowDown } = require('./middleware/rateLimiter');

// Import routes
const authRoutes = require('./routes/authRoutesEnhanced');
const messageRoutes = require('./routes/messageRoutesEnhanced');
const friendshipRoutes = require('./routes/friendshipRoutes');
const adminRoutes = require('./routes/adminRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const supportRoutes = require('./routes/supportRoutes');
// Add your existing routes
// const trottinetteRoutes = require('./routes/trottinetteRoutes');
// const locationRoutes = require('./routes/locationRoutes');
// const avisRoutes = require('./routes/avisRoutes');

// Initialize Express app
const app = express();
const server = http.createServer(app);

// Initialize Socket.io
const io = initializeSocket(server);

// Make io accessible in routes
app.set('io', io);
global.io = io;

// ==================== MIDDLEWARE ====================

// Security headers
app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

// CORS configuration
app.use(cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));

// Compression
app.use(compression());

// Logging
if (process.env.NODE_ENV !== 'test') {
    app.use(morgan('combined'));
}

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Global rate limiter
app.use(globalLimiter);

// Slow down excessive requests
app.use(apiSlowDown);

// Static files (uploads)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ==================== DATABASE ====================

const connectDB = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/scootrent', {
            // Options are now default in mongoose 6+
        });
        console.log('✅ MongoDB connecté');
    } catch (error) {
        console.error('❌ Erreur de connexion MongoDB:', error.message);
        process.exit(1);
    }
};

// ==================== ROUTES ====================

// Health check
app.get('/test/health', (req, res) => {
    res.status(200).json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        memory: process.memoryUsage()
    });
});

// API routes
app.use('/auth', authRoutes);
app.use('/messages', messageRoutes);
app.use('/friends', friendshipRoutes);
app.use('/admin', adminRoutes);
app.use('/notifications', notificationRoutes);
app.use('/support', supportRoutes);

// Add your existing routes
// app.use('/trottinettes', trottinetteRoutes);
// app.use('/locations', locationRoutes);
// app.use('/avis', avisRoutes);

// API documentation redirect
app.get('/docs', (req, res) => {
    res.redirect('/api-docs');
});

// ==================== ERROR HANDLING ====================

// 404 handler
app.use((req, res, next) => {
    res.status(404).json({
        statusCode: 404,
        message: 'Route non trouvée',
        path: req.path
    });
});

// Global error handler
app.use((err, req, res, next) => {
    console.error('Error:', err);
    
    // Mongoose validation error
    if (err.name === 'ValidationError') {
        const errors = Object.values(err.errors).map(e => e.message);
        return res.status(400).json({
            statusCode: 400,
            message: 'Erreur de validation',
            details: errors
        });
    }
    
    // Mongoose duplicate key error
    if (err.code === 11000) {
        const field = Object.keys(err.keyValue)[0];
        return res.status(409).json({
            statusCode: 409,
            message: `${field} déjà utilisé`
        });
    }
    
    // JWT errors
    if (err.name === 'JsonWebTokenError') {
        return res.status(401).json({
            statusCode: 401,
            message: 'Token invalide'
        });
    }
    
    if (err.name === 'TokenExpiredError') {
        return res.status(401).json({
            statusCode: 401,
            message: 'Token expiré'
        });
    }
    
    // Default error
    res.status(err.status || 500).json({
        statusCode: err.status || 500,
        message: err.message || 'Erreur serveur interne'
    });
});

// ==================== GRACEFUL SHUTDOWN ====================

const gracefulShutdown = async (signal) => {
    console.log(`\n${signal} reçu. Fermeture gracieuse...`);
    
    // Close server
    server.close(() => {
        console.log('Serveur HTTP fermé');
    });
    
    // Close Socket.io
    io.close(() => {
        console.log('Socket.io fermé');
    });
    
    // Close MongoDB connection
    await mongoose.connection.close();
    console.log('MongoDB déconnecté');
    
    process.exit(0);
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// ==================== START SERVER ====================

const PORT = process.env.PORT || 3001;

const startServer = async () => {
    await connectDB();
    
    server.listen(PORT, () => {
        console.log(`
╔══════════════════════════════════════════════════════════╗
║                    🛴 SCOOTRENT API 🛴                    ║
╠══════════════════════════════════════════════════════════╣
║  Server:     http://localhost:${PORT}                       ║
║  Socket.io:  ws://localhost:${PORT}                         ║
║  Health:     http://localhost:${PORT}/test/health           ║
║  Env:        ${process.env.NODE_ENV || 'development'}                            ║
╚══════════════════════════════════════════════════════════╝
        `);
    });
};

startServer().catch(console.error);

module.exports = { app, server, io };
