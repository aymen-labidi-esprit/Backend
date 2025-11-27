const rateLimit = require('express-rate-limit');
const RedisStore = require('rate-limit-redis');
const Redis = require('ioredis');

// Redis client (optional - falls back to memory if not available)
let redisClient = null;
try {
    if (process.env.REDIS_URL) {
        redisClient = new Redis(process.env.REDIS_URL);
        redisClient.on('error', (err) => {
            console.warn('Redis connection error, falling back to memory store:', err.message);
            redisClient = null;
        });
    }
} catch (err) {
    console.warn('Redis not available, using memory store for rate limiting');
}

// Helper to create rate limiter with optional Redis
const createLimiter = (options) => {
    const config = {
        ...options,
        standardHeaders: true,
        legacyHeaders: false,
        message: {
            statusCode: 429,
            message: options.message || 'Trop de requêtes, veuillez réessayer plus tard',
            retryAfter: Math.ceil(options.windowMs / 1000)
        },
        keyGenerator: (req) => {
            // Use user ID if authenticated, otherwise IP
            return req.utilisateur?.id || req.ip;
        }
    };

    if (redisClient) {
        config.store = new RedisStore({
            sendCommand: (...args) => redisClient.call(...args),
            prefix: `rl:${options.prefix || 'default'}:`
        });
    }

    return rateLimit(config);
};

// ==================== RATE LIMITERS ====================

// Global rate limiter - applies to all routes
const globalLimiter = createLimiter({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 1000, // 1000 requests per 15 minutes
    prefix: 'global',
    message: 'Trop de requêtes depuis cette IP'
});

// Authentication rate limiters
const loginLimiter = createLimiter({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5, // 5 login attempts
    prefix: 'login',
    message: 'Trop de tentatives de connexion. Réessayez dans 15 minutes.',
    skipSuccessfulRequests: true
});

const registerLimiter = createLimiter({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 5, // 5 registrations per hour per IP
    prefix: 'register',
    message: 'Trop de créations de compte. Réessayez dans 1 heure.'
});

const passwordResetLimiter = createLimiter({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 3, // 3 password reset requests
    prefix: 'password-reset',
    message: 'Trop de demandes de réinitialisation. Réessayez dans 1 heure.'
});

// API rate limiters
const apiLimiter = createLimiter({
    windowMs: 60 * 1000, // 1 minute
    max: 100, // 100 requests per minute
    prefix: 'api',
    message: 'Limite API atteinte. Réessayez dans 1 minute.'
});

const strictApiLimiter = createLimiter({
    windowMs: 60 * 1000, // 1 minute
    max: 30, // 30 requests per minute
    prefix: 'api-strict',
    message: 'Limite API stricte atteinte.'
});

// Messaging rate limiters
const messageLimiter = createLimiter({
    windowMs: 60 * 1000, // 1 minute
    max: 30, // 30 messages per minute
    prefix: 'message',
    message: 'Vous envoyez trop de messages. Attendez un moment.'
});

// File upload rate limiter
const uploadLimiter = createLimiter({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 50, // 50 uploads per hour
    prefix: 'upload',
    message: 'Trop de fichiers uploadés. Réessayez plus tard.'
});

// Review rate limiter
const reviewLimiter = createLimiter({
    windowMs: 24 * 60 * 60 * 1000, // 24 hours
    max: 10, // 10 reviews per day
    prefix: 'review',
    message: 'Vous avez atteint la limite d\'avis pour aujourd\'hui.'
});

// Search rate limiter
const searchLimiter = createLimiter({
    windowMs: 60 * 1000, // 1 minute
    max: 20, // 20 searches per minute
    prefix: 'search',
    message: 'Trop de recherches. Réessayez dans un moment.'
});

// Admin actions limiter (less strict but still protected)
const adminLimiter = createLimiter({
    windowMs: 60 * 1000, // 1 minute
    max: 200, // 200 admin requests per minute
    prefix: 'admin',
    message: 'Limite admin atteinte.'
});

// ==================== DYNAMIC RATE LIMITING ====================

// Adaptive rate limiter based on user behavior
const createAdaptiveLimiter = (baseMax, windowMs = 60000) => {
    const userScores = new Map();
    
    return async (req, res, next) => {
        const userId = req.utilisateur?.id || req.ip;
        let score = userScores.get(userId) || 100;
        
        // Adjust score based on behavior
        if (req.previousViolation) {
            score = Math.max(10, score - 20);
        } else {
            score = Math.min(100, score + 1);
        }
        
        userScores.set(userId, score);
        
        // Calculate dynamic limit
        const dynamicMax = Math.floor(baseMax * (score / 100));
        
        const limiter = createLimiter({
            windowMs,
            max: dynamicMax,
            prefix: 'adaptive'
        });
        
        return limiter(req, res, next);
    };
};

// ==================== MIDDLEWARE HELPERS ====================

// Skip rate limiting for certain conditions
const skipIf = (limiter, condition) => {
    return (req, res, next) => {
        if (condition(req)) {
            return next();
        }
        return limiter(req, res, next);
    };
};

// Apply different limits for authenticated vs unauthenticated users
const tieredLimiter = (authLimit, unauthLimit, windowMs = 60000) => {
    const authLimiter = createLimiter({
        windowMs,
        max: authLimit,
        prefix: 'tiered-auth'
    });
    
    const unauthLimiter = createLimiter({
        windowMs,
        max: unauthLimit,
        prefix: 'tiered-unauth'
    });
    
    return (req, res, next) => {
        if (req.utilisateur) {
            return authLimiter(req, res, next);
        }
        return unauthLimiter(req, res, next);
    };
};

// Slow down instead of blocking
const slowDown = require('express-slow-down');
const createSlowDown = (options) => {
    const config = {
        windowMs: options.windowMs || 60 * 1000,
        delayAfter: options.delayAfter || 50,
        delayMs: (hits) => hits * (options.delayMs || 100),
        maxDelayMs: options.maxDelayMs || 5000
    };
    
    if (redisClient) {
        config.store = new RedisStore({
            sendCommand: (...args) => redisClient.call(...args),
            prefix: `sd:${options.prefix || 'default'}:`
        });
    }
    
    return slowDown(config);
};

const apiSlowDown = createSlowDown({
    windowMs: 60 * 1000,
    delayAfter: 50,
    delayMs: 100,
    prefix: 'api-slow'
});

module.exports = {
    // Main limiters
    globalLimiter,
    loginLimiter,
    registerLimiter,
    passwordResetLimiter,
    apiLimiter,
    strictApiLimiter,
    messageLimiter,
    uploadLimiter,
    reviewLimiter,
    searchLimiter,
    adminLimiter,
    
    // Utilities
    createLimiter,
    createAdaptiveLimiter,
    skipIf,
    tieredLimiter,
    
    // Slow down
    apiSlowDown,
    createSlowDown,
    
    // Redis client for external use
    redisClient
};
