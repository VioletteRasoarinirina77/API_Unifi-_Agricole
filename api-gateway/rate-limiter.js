// api-gateway/rate-limiter.js - Configuration avancée
const rateLimit = require('express-rate-limit');
const RedisStore = require('rate-limit-redis');
const Redis = require('ioredis');

const redisClient = new Redis({
    host: process.env.REDIS_HOST || 'localhost',
    port: process.env.REDIS_PORT || 6379,
});

// Limiteur par IP
const ipLimiter = rateLimit({
    store: new RedisStore({
        sendCommand: (...args) => redisClient.call(...args),
    }),
    windowMs: 60 * 1000, // 1 minute
    max: 100, // 100 requêtes par minute
    message: { error: 'Trop de requêtes, veuillez réessayer dans une minute' },
    keyGenerator: (req) => req.ip,
});

// Limiteur par endpoint sensible
const strictLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 20, // 20 requêtes par minute pour les endpoints sensibles
    message: { error: 'Limite de requêtes dépassée pour cet endpoint' },
});

// Limiteur pour prédictions
const predictLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 50,
    message: { error: 'Limite de prédictions dépassée' },
});

module.exports = { ipLimiter, strictLimiter, predictLimiter };