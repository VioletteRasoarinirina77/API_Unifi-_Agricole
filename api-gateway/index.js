// api-gateway/index.js - 

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const compression = require("compression");
const rateLimit = require("express-rate-limit");
const { createProxyMiddleware } = require("http-proxy-middleware");
const NodeCache = require("node-cache");
const winston = require("winston");
const { Connection, Client } = require("@temporalio/client");

const app = express();
const PORT = process.env.PORT || 5000;
const API_KEY = process.env.API_KEY || "agriculture-secret-key-2024";

// ======================================================
// CACHE
// ======================================================
const cache = new NodeCache({
    stdTTL: 300,
    checkperiod: 60,
    useClones: false
});

// ======================================================
// LOGGER
// ======================================================
const logger = winston.createLogger({
    level: "info",
    format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.printf(({ timestamp, level, message }) => {
            return `${timestamp} [${level.toUpperCase()}]: ${message}`;
        })
    ),
    transports: [
        new winston.transports.Console(),
        new winston.transports.File({ filename: "gateway.log" })
    ]
});

// ======================================================
// SERVICES CONFIGURATION
// ======================================================
const services = {
    region: { url: "http://localhost:8001", timeout: 10000, cache: true },
    prediction: { url: "http://localhost:8002", timeout: 30000, cache: false },
    recommendation: { url: "http://localhost:8003", timeout: 15000, cache: true },
    analytics: { url: "http://localhost:8004", timeout: 15000, cache: true }
};

// ======================================================
// MIDDLEWARES (avant tout)
// ======================================================
app.use(cors({
    origin: "*",
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"]
}));

app.use(helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" }
}));

app.use(compression({ level: 6 }));

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// Middleware de logging des requêtes
app.use((req, res, next) => {
    const start = Date.now();
    res.on("finish", () => {
        const duration = Date.now() - start;
        logger.info(`${req.method} ${req.originalUrl} - ${res.statusCode} - ${duration}ms`);
    });
    next();
});

// ======================================================
// RATE LIMIT
// ======================================================
const limiter = rateLimit({
    windowMs: 60 * 1000,
    max: 100,
    message: { error: "Too many requests", limit: 100, window: "1 minute" },
    standardHeaders: true,
    legacyHeaders: false
});
app.use("/api", limiter);

const workflowLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 20,
    message: { error: "Too many workflow requests", limit: 20 }
});
app.use("/api/workflow", workflowLimiter);

// ======================================================
// CACHE MIDDLEWARE
// ======================================================
const cacheMiddleware = (duration = 300) => {
    return (req, res, next) => {
        if (req.method !== "GET") {
            return next();
        }

        const key = `cache:${req.originalUrl}`;
        const cached = cache.get(key);

        if (cached) {
            logger.info(`CACHE HIT: ${key}`);
            return res.json(cached);
        }

        const originalJson = res.json;
        res.json = function (body) {
            if (res.statusCode === 200) {
                cache.set(key, body, duration);
                logger.info(`CACHE SET: ${key} (TTL: ${duration}s)`);
            }
            return originalJson.call(this, body);
        };

        next();
    };
};

// ======================================================
// TEMPORAL CLIENT
// ======================================================
let temporalClient = null;

async function initTemporal() {
    try {
        const connection = await Connection.connect({
            address: process.env.TEMPORAL_ADDRESS || "localhost:7233"
        });
        temporalClient = new Client({ connection });
        logger.info("✅ Temporal Client connected successfully");
        return true;
    } catch (error) {
        logger.error(`❌ Temporal connection failed: ${error.message}`);
        return false;
    }
}

initTemporal().then(connected => {
    if (!connected) {
        logger.warn("⚠️ Temporal unavailable - workflow endpoints disabled");
    }
});

// ======================================================
// AUTHENTIFICATION MIDDLEWARE
// ======================================================
const authMiddleware = (req, res, next) => {
    // Endpoints publics (sans authentification)
    const publicEndpoints = ["/health", "/", "/docs", "/api/info", "/api/cultures", "/api/regions/list"];

    // Vérifier si le chemin est public
    if (publicEndpoints.includes(req.path) || req.path === "/api/regions/list") {
        return next();
    }

    const authHeader = req.headers.authorization;

    if (!authHeader) {
        logger.warn(`Accès non autorisé: ${req.method} ${req.path} - Pas de token`);
        return res.status(401).json({
            error: "Authentification requise",
            message: "Veuillez fournir un token Bearer"
        });
    }

    const token = authHeader.split(" ")[1];

    if (!token || token !== API_KEY) {
        logger.warn(`Token invalide: ${req.method} ${req.path}`);
        return res.status(403).json({ error: "Token invalide" });
    }

    logger.debug(`Authentification réussie: ${req.method} ${req.path}`);
    next();
};

// ======================================================
// ⚠️ IMPORTANT: ENDPOINTS SPÉCIFIQUES AVANT LES PROXYS
// ======================================================

// Endpoint pour récupérer toutes les cultures disponibles
app.get("/api/cultures", cacheMiddleware(3600), async (req, res) => {
    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000);

        const response = await fetch(`${services.prediction.url}/cultures`, {
            signal: controller.signal,
            headers: { 'Authorization': `Bearer ${API_KEY}` }
        });
        clearTimeout(timeoutId);

        if (response.ok) {
            const data = await response.json();
            return res.json(data);
        }
    } catch (error) {
        logger.warn(`Impossible de contacter prediction service: ${error.message}`);
    }

    // Fallback: retourner une liste par défaut
    logger.error("Aucun service disponible pour récupérer les cultures");
    res.json({
        cultures: ["Riz", "Maïs", "Manioc", "Haricot", "Pomme de terre", "Vanille", "Arachide", "Girofle", "Café", "Blé", "Patate douce", "Cacao", "Ylang-Ylang", "Banane"],
        available: false,
        error: "Service temporarily unavailable - using default list"
    });
});

// Endpoint spécifique pour la liste des régions (AVANT le proxy)
app.get("/api/regions/list", cacheMiddleware(3600), async (req, res) => {
    logger.info(`GET /api/regions/list - Fetching regions list`);

    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000);

        const response = await fetch(`${services.region.url}/regions`, { signal: controller.signal });
        clearTimeout(timeoutId);

        if (response.ok) {
            const data = await response.json();
            logger.info(`Regions list retrieved successfully: ${data.regions?.length || 0} regions`);
            return res.json(data);
        }
    } catch (error) {
        logger.warn(`Impossible de contacter region service: ${error.message}`);
    }

    // Fallback: retourner une liste par défaut
    const defaultRegions = [
        "Alaotra Mangoro", "Analamanga", "Vakinankaratra", "Boeny", "Menabe",
        "Androy", "Sava", "Analanjirofo", "Sofia", "Haute Matsiatra",
        "Atsimo Andrefana", "Diana", "Itasy", "Amoron'i Mania", "Ihorombe",
        "Bongolava", "Melaky", "Vatovavy", "Fitovinany", "Atsinanana", "Betsiboka", "Anosy"
    ];

    logger.info(`Using default regions list (${defaultRegions.length} regions)`);
    res.json({
        regions: defaultRegions,
        available: false,
        error: "Region service unavailable - using default list",
        timestamp: new Date().toISOString()
    });
});

// Endpoint d'information
app.get("/api/info", cacheMiddleware(3600), async (req, res) => {
    try {
        // Récupérer les régions
        let regions = [];
        try {
            const regionsRes = await fetch(`${services.region.url}/regions`);
            if (regionsRes.ok) {
                const regionsData = await regionsRes.json();
                regions = regionsData.regions || [];
            }
        } catch (e) {
            logger.warn(`Region service unavailable for /info: ${e.message}`);
        }

        // Si pas de régions, utiliser la liste par défaut
        if (regions.length === 0) {
            regions = [
                "Alaotra Mangoro", "Analamanga", "Vakinankaratra", "Boeny", "Menabe",
                "Androy", "Sava", "Analanjirofo", "Sofia", "Haute Matsiatra",
                "Atsimo Andrefana", "Diana", "Itasy", "Amoron'i Mania", "Ihorombe",
                "Bongolava", "Melaky", "Vatovavy", "Fitovinany", "Atsinanana", "Betsiboka", "Anosy"
            ];
        }

        // Récupérer les cultures
        let cultures = [];
        try {
            const culturesRes = await fetch(`${services.prediction.url}/cultures`, {
                headers: { 'Authorization': `Bearer ${API_KEY}` }
            });
            if (culturesRes.ok) {
                const culturesData = await culturesRes.json();
                cultures = culturesData.cultures || [];
            }
        } catch (e) {
            logger.warn(`Prediction service unavailable for /info: ${e.message}`);
        }

        // Si pas de cultures, utiliser la liste par défaut
        if (cultures.length === 0) {
            cultures = ["Riz", "Maïs", "Manioc", "Haricot", "Pomme de terre", "Vanille", "Arachide", "Girofle", "Café", "Blé", "Patate douce"];
        }

        res.json({
            regions: regions,
            cultures: cultures,
            seasons: [
                { value: "Pluvieuse", label: "🌧️ Pluvieuse (Novembre - Mars)" },
                { value: "Sèche", label: "☀️ Sèche (Avril - Octobre)" },
                { value: "Froide", label: "❄️ Froide (Juin - Août)" }
            ],
            risks: ["Faible", "Moyen", "Élevé"],
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        logger.error(`Info endpoint error: ${error.message}`);
        res.json({
            regions: ["Alaotra Mangoro", "Analamanga", "Vakinankaratra", "Boeny", "Menabe", "Androy", "Sava", "Analanjirofo"],
            cultures: ["Riz", "Maïs", "Manioc", "Haricot", "Pomme de terre", "Vanille", "Arachide", "Girofle"],
            seasons: [
                { value: "Pluvieuse", label: "🌧️ Pluvieuse (Novembre - Mars)" },
                { value: "Sèche", label: "☀️ Sèche (Avril - Octobre)" },
                { value: "Froide", label: "❄️ Froide (Juin - Août)" }
            ],
            risks: ["Faible", "Moyen", "Élevé"],
            error: "Partial service unavailable",
            timestamp: new Date().toISOString()
        });
    }
});

// ======================================================
// AUTHENTIFICATION - Appliquer à tous les autres endpoints
// ======================================================
app.use("/api", authMiddleware);

// ======================================================
// WORKFLOW ENDPOINTS (TEMPORAL)
// ======================================================

app.post("/api/workflow/predict", async (req, res) => {
    try {
        if (!temporalClient) {
            return res.status(503).json({
                success: false,
                error: "Temporal service unavailable",
                workflow_id: null
            });
        }

        const { region, culture, season, surface_ha } = req.body;

        if (!region || !culture || !season || !surface_ha) {
            return res.status(400).json({
                success: false,
                error: "Missing required fields: region, culture, season, surface_ha"
            });
        }

        const workflowId = `prediction-${region}-${culture}-${Date.now()}`;

        logger.info(`🚀 Starting workflow: ${workflowId}`);

        const workflow = await temporalClient.workflow.start(
            "AgriculturePredictionWorkflow",
            {
                taskQueue: "agriculture-task-queue",
                args: [{ region, culture, season, surface_ha }],
                workflowId: workflowId,
                retry: { maximumAttempts: 3, initialInterval: "1s" }
            }
        );

        logger.info(`✅ Workflow started: ${workflow.workflowId}`);

        res.json({
            success: true,
            workflow_id: workflowId,
            status: "started",
            message: "Workflow started. Check /api/workflow/status/:workflowId for results."
        });

        (async () => {
            try {
                const result = await workflow.result();
                logger.info(`✅ Workflow completed: ${workflowId}`);
                cache.set(`workflow_result:${workflowId}`, result, 3600);
            } catch (error) {
                logger.error(`❌ Workflow failed: ${workflowId} - ${error.message}`);
                cache.set(`workflow_result:${workflowId}`, { error: error.message }, 3600);
            }
        })();

    } catch (error) {
        logger.error(`Workflow error: ${error.message}`);
        res.status(500).json({
            success: false,
            error: error.message,
            workflow_id: null
        });
    }
});

app.get("/api/workflow/status/:workflowId", async (req, res) => {
    try {
        if (!temporalClient) {
            return res.status(503).json({ error: "Temporal service unavailable" });
        }

        const { workflowId } = req.params;
        const cachedResult = cache.get(`workflow_result:${workflowId}`);
        if (cachedResult && cachedResult.error === undefined) {
            return res.json({
                workflow_id: workflowId,
                status: "COMPLETED",
                cached: true,
                result: cachedResult
            });
        }

        const handle = temporalClient.workflow.getHandle(workflowId);
        const description = await handle.describe();

        res.json({
            workflow_id: workflowId,
            status: description.status.name,
            start_time: description.startTime,
            close_time: description.closeTime,
            running: description.status.name === "RUNNING",
            completed: description.status.name === "COMPLETED",
            failed: description.status.name === "FAILED"
        });
    } catch (error) {
        res.status(404).json({
            error: `Workflow ${req.params.workflowId} not found`,
            message: error.message
        });
    }
});

app.get("/api/workflow/result/:workflowId", async (req, res) => {
    try {
        if (!temporalClient) {
            return res.status(503).json({ error: "Temporal service unavailable" });
        }

        const { workflowId } = req.params;
        const cachedResult = cache.get(`workflow_result:${workflowId}`);
        if (cachedResult) {
            return res.json({
                success: true,
                workflow_id: workflowId,
                result: cachedResult,
                from_cache: true
            });
        }

        const handle = temporalClient.workflow.getHandle(workflowId);
        const result = await handle.result({ timeout: "5s" });
        cache.set(`workflow_result:${workflowId}`, result, 3600);

        res.json({
            success: true,
            workflow_id: workflowId,
            result: result,
            from_cache: false
        });
    } catch (error) {
        if (error.message.includes("timeout")) {
            res.status(202).json({
                success: false,
                workflow_id: req.params.workflowId,
                status: "running",
                message: "Workflow still running"
            });
        } else {
            res.status(404).json({
                error: `Workflow ${req.params.workflowId} not found or failed`,
                message: error.message
            });
        }
    }
});

// ======================================================
// PROXY ENDPOINTS (APRÈS les endpoints spécifiques)
// ======================================================

// Region Service Proxy - ⚠️ NE PAS mettre avant /api/regions/list
app.use(
    "/api/regions",
    cacheMiddleware(300),
    createProxyMiddleware({
        target: services.region.url,
        changeOrigin: true,
        proxyTimeout: services.region.timeout,
        timeout: services.region.timeout,
        pathRewrite: { "^/api/regions": "/regions" },
        onError: (err, req, res) => {
            logger.error(`Region proxy error: ${err.message}`);
            if (!res.headersSent) {
                res.status(503).json({ error: "Region service unavailable", service: "region" });
            }
        }
    })
);

// Prediction Service Proxy
app.use(
    "/api/predict",
    createProxyMiddleware({
        target: services.prediction.url,
        changeOrigin: true,
        proxyTimeout: services.prediction.timeout,
        timeout: services.prediction.timeout,
        pathRewrite: { "^/api/predict": "/predict" },
        onProxyReq: (proxyReq, req, res) => {
            if (req.body && Object.keys(req.body).length > 0) {
                const bodyData = JSON.stringify(req.body);
                proxyReq.setHeader('Content-Type', 'application/json');
                proxyReq.setHeader('Content-Length', Buffer.byteLength(bodyData));
                proxyReq.write(bodyData);
            }
        },
        onError: (err, req, res) => {
            logger.error(`Prediction proxy error: ${err.message}`);
            if (!res.headersSent) {
                res.status(503).json({
                    error: "Prediction service unavailable",
                    message: "Le service de prédiction n'est pas disponible"
                });
            }
        }
    })
);

// Recommendation Service Proxy
// Ajoutez CET endpoint AVANT le proxy (vers ligne 345, après /api/info)

// Endpoint de recommandation direct avec fallback (avant le proxy)
app.post("/api/recommend", async (req, res) => {
    logger.info(`POST /api/recommend - Request received`);

    // Essayer d'abord le service de recommandation
    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 15000);

        const response = await fetch(`${services.recommendation.url}/recommend`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${API_KEY}`
            },
            body: JSON.stringify(req.body),
            signal: controller.signal
        });

        clearTimeout(timeoutId);

        if (response.ok) {
            const data = await response.json();
            logger.info(`Recommendation service returned ${data.recommendations?.length || 0} recommendations`);
            return res.json(data);
        }
    } catch (error) {
        logger.warn(`Recommendation service unavailable: ${error.message}`);
    }

    // FALLBACK: Générer des recommandations localement
    logger.info("Using fallback recommendation engine");

    try {
        const fallbackRecommendations = await generateFallbackRecommendations(req.body);
        return res.json(fallbackRecommendations);
    } catch (error) {
        logger.error(`Fallback recommendation failed: ${error.message}`);
        res.status(503).json({
            error: "Recommendation service unavailable",
            message: "Le service de recommandation n'est pas disponible pour le moment",
            fallback: false
        });
    }
});

// Fonction de fallback (à ajouter avant l'app.listen)
async function generateFallbackRecommendations(params) {
    const { region, season, limit = 5, min_yield = null, exclude_high_risk = false } = params;

    // Base de données locale des cultures par région et saison
    const cultureDatabase = {
        // Régions et leurs cultures adaptées
        "Analamanga": {
            "Pluvieuse": [
                { name: "Riz", yield: 5.2, risk: "Faible", confidence: 0.92 },
                { name: "Maïs", yield: 4.5, risk: "Moyen", confidence: 0.85 },
                { name: "Haricot", yield: 3.2, risk: "Faible", confidence: 0.88 }
            ],
            "Sèche": [
                { name: "Manioc", yield: 4.8, risk: "Faible", confidence: 0.87 },
                { name: "Patate douce", yield: 3.5, risk: "Faible", confidence: 0.84 }
            ]
        },
        "Alaotra Mangoro": {
            "Pluvieuse": [
                { name: "Riz", yield: 6.5, risk: "Faible", confidence: 0.95 },
                { name: "Maïs", yield: 4.8, risk: "Moyen", confidence: 0.86 }
            ]
        },
        "Vakinankaratra": {
            "Pluvieuse": [
                { name: "Pomme de terre", yield: 4.2, risk: "Faible", confidence: 0.89 },
                { name: "Riz", yield: 4.5, risk: "Moyen", confidence: 0.84 }
            ],
            "Froide": [
                { name: "Pomme de terre", yield: 3.8, risk: "Moyen", confidence: 0.82 },
                { name: "Blé", yield: 2.5, risk: "Faible", confidence: 0.79 }
            ]
        },
        "Boeny": {
            "Sèche": [
                { name: "Manioc", yield: 5.2, risk: "Faible", confidence: 0.91 },
                { name: "Arachide", yield: 3.2, risk: "Faible", confidence: 0.86 }
            ]
        }
    };

    // Fallback général si la région n'est pas dans la DB
    const defaultCultures = [
        { name: "Riz", yield: 4.5, risk: "Moyen", confidence: 0.80 },
        { name: "Maïs", yield: 4.0, risk: "Moyen", confidence: 0.78 },
        { name: "Manioc", yield: 4.2, risk: "Faible", confidence: 0.82 },
        { name: "Haricot", yield: 3.0, risk: "Faible", confidence: 0.75 },
        { name: "Patate douce", yield: 3.5, risk: "Faible", confidence: 0.77 }
    ];

    // Obtenir les cultures pour la région/saison
    let cultures = cultureDatabase[region]?.[season] || defaultCultures;

    // Appliquer les filtres
    let filtered = [...cultures];

    if (min_yield) {
        filtered = filtered.filter(c => c.yield >= min_yield);
    }

    if (exclude_high_risk) {
        filtered = filtered.filter(c => c.risk !== "Élevé");
    }

    // Trier par rendement et limiter
    filtered.sort((a, b) => b.yield - a.yield);
    filtered = filtered.slice(0, limit);

    // Formater la réponse
    const recommendations = filtered.map((c, idx) => ({
        culture: c.name,
        expected_yield: c.yield,
        risk: c.risk,
        confidence: c.confidence,
        adapted: true,
        reason: getRecommendationReason(c.name, region, season)
    }));

    return {
        success: true,
        region: region,
        season: season,
        recommendations: recommendations,
        best_culture: recommendations[0]?.culture || null,
        metadata: {
            total_considered: cultures.length,
            avg_yield_top5: recommendations.reduce((sum, r) => sum + r.expected_yield, 0) / recommendations.length,
            fallback: true,
            timestamp: new Date().toISOString()
        }
    };
}

function getRecommendationReason(culture, region, season) {
    const reasons = {
        "Riz": `Excellent rendement en saison ${season} dans la région ${region}`,
        "Maïs": `Bonne adaptation aux conditions de ${region} en saison ${season}`,
        "Manioc": `Culture résistante bien adaptée à la région ${region}`,
        "Haricot": `Culture légumineuse fixant l'azote, bon rendement`,
        "Pomme de terre": `Culture à forte valeur ajoutée adaptée à ${region}`,
        "Patate douce": `Culture rustique avec bon rendement énergétique`
    };
    return reasons[culture] || `Culture recommandée pour ${region} en saison ${season}`;
}

// Analytics Service Proxy
app.use(
    "/api/analytics",
    cacheMiddleware(600),
    createProxyMiddleware({
        target: services.analytics.url,
        changeOrigin: true,
        proxyTimeout: services.analytics.timeout,
        timeout: services.analytics.timeout,
        pathRewrite: { "^/api/analytics": "/analytics" },
        onError: (err, req, res) => {
            logger.error(`Analytics proxy error: ${err.message}`);
            if (!res.headersSent) {
                res.status(503).json({ error: "Analytics service unavailable", service: "analytics" });
            }
        }
    })
);

// ======================================================
// ADMIN ENDPOINTS
// ======================================================

app.post("/admin/cache/clear", async (req, res) => {
    const stats = cache.getStats();
    cache.flushAll();
    logger.info("Cache cleared by admin");
    res.json({
        success: true,
        message: "Cache cleared",
        previous_stats: stats,
        timestamp: new Date().toISOString()
    });
});

app.get("/admin/metrics", async (req, res) => {
    res.json({
        cache: cache.getStats(),
        services: Object.keys(services),
        temporal_connected: temporalClient !== null,
        uptime: process.uptime(),
        memory_usage: process.memoryUsage(),
        timestamp: new Date().toISOString()
    });
});

// ======================================================
// PUBLIC ENDPOINTS
// ======================================================

app.get("/", (req, res) => {
    res.json({
        name: "Agriculture Madagascar API Gateway",
        version: "3.0.0",
        port: PORT,
        features: {
            orchestration: "Temporal",
            messaging: "Kafka",
            cache: "NodeCache",
            rate_limit: "100 req/min",
            auth: "Bearer Token"
        },
        endpoints: {
            info: {
                cultures: "GET /api/cultures",
                regions_list: "GET /api/regions/list",
                all_info: "GET /api/info"
            },
            workflow: {
                predict: "POST /api/workflow/predict",
                status: "GET /api/workflow/status/:workflowId",
                result: "GET /api/workflow/result/:workflowId"
            },
            direct: {
                regions: "GET /api/regions",
                predict: "POST /api/predict",
                recommend: "POST /api/recommend",
                analytics: "GET /api/analytics/statistics"
            }
        },
        authentication: "Bearer token required for all /api endpoints (except /api/info, /api/cultures, /api/regions/list)"
    });
});

app.get("/health", async (req, res) => {
    const status = {
        gateway: "healthy",
        timestamp: new Date().toISOString(),
        services: {},
        temporal: temporalClient ? "connected" : "disconnected",
        cache: cache.getStats()
    };

    for (const [name, config] of Object.entries(services)) {
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 3000);
            const response = await fetch(`${config.url}/health`, { signal: controller.signal });
            clearTimeout(timeoutId);
            status.services[name] = response.ok ? "healthy" : "unhealthy";
        } catch (error) {
            status.services[name] = "unavailable";
        }
    }

    const allHealthy = Object.values(status.services).every(s => s === "healthy");
    res.status(allHealthy ? 200 : 503).json(status);
});

// ======================================================
// GESTION DES ERREURS 404
// ======================================================
app.use("*", (req, res) => {
    res.status(404).json({
        error: "Endpoint not found",
        path: req.originalUrl,
        method: req.method,
        available_endpoints: [
            "GET /health",
            "GET /docs",
            "GET /api/info",
            "GET /api/cultures",
            "GET /api/regions/list",
            "POST /api/workflow/predict",
            "GET /api/workflow/status/:workflowId",
            "GET /api/workflow/result/:workflowId",
            "GET /api/regions",
            "POST /api/predict",
            "POST /api/recommend",
            "GET /api/analytics/statistics",
            "POST /admin/cache/clear",
            "GET /admin/metrics"
        ]
    });
});

// ======================================================
// START SERVER
// ======================================================
app.listen(PORT, () => {
    console.log(`\n${"=".repeat(60)}`);
    console.log(`🚀 API Gateway démarré sur http://localhost:${PORT}`);
    console.log(`${"=".repeat(60)}`);
    console.log(`📊 Health check:    http://localhost:${PORT}/health`);
    console.log(`📚 Documentation:   http://localhost:${PORT}/docs`);
    console.log(`\n🌾 ENDPOINTS DISPONIBLES:`);
    console.log(`   • GET  /api/regions/list   - Liste des régions`);
    console.log(`   • GET  /api/cultures       - Liste des cultures`);
    console.log(`   • GET  /api/info           - Informations complètes`);
    console.log(`   • POST /api/predict        - Prédiction directe`);
    console.log(`   • POST /api/workflow/predict - Workflow Temporal`);
    console.log(`${"=".repeat(60)}\n`);
});