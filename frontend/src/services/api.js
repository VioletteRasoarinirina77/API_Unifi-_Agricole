// frontend/src/services/api.js - VERSION COMPLÈTE CORRIGÉE

const API_GATEWAY = "http://localhost:5000";
const API_KEY = "agriculture-secret-key-2024";

const apiClient = async (endpoint, options = {}) => {
    const url = `${API_GATEWAY}${endpoint}`;

    const config = {
        ...options,
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${API_KEY}`,
            ...options.headers
        }
    };

    try {
        const response = await fetch(url, config);

        const contentType = response.headers.get("content-type");
        if (!contentType || !contentType.includes("application/json")) {
            const text = await response.text();
            console.error(`Non-JSON response from ${endpoint}:`, text.substring(0, 200));
            throw new Error(`Service returned ${response.status} with non-JSON response`);
        }

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || data.message || `Erreur ${response.status}`);
        }

        return data;

    } catch (error) {
        console.error(`API Error [${endpoint}]:`, error);
        throw {
            endpoint,
            message: error.message,
            timestamp: new Date().toISOString(),
            isNetworkError: error.message.includes('fetch') || error.message.includes('network')
        };
    }
};

const apiClientWithRetry = async (endpoint, options = {}, maxRetries = 3) => {
    let lastError;

    for (let i = 0; i < maxRetries; i++) {
        try {
            return await apiClient(endpoint, options);
        } catch (error) {
            lastError = error;
            console.warn(`Retry ${i + 1}/${maxRetries} for ${endpoint}`);

            if (i < maxRetries - 1) {
                await new Promise(resolve => setTimeout(resolve, Math.pow(2, i) * 1000));
            }
        }
    }

    throw lastError;
};

export const agricultureApi = {
    // ============================================
    // INFO - Nouvelle méthode pour récupérer toutes les données
    // ============================================
    getInfo: async () => {
        try {
            // Essayer d'abord l'endpoint /api/info
            const info = await apiClientWithRetry("/api/info");
            return info;
        } catch (error) {
            console.warn("Info endpoint unavailable, building from separate calls");

            // Fallback: construire l'info à partir d'appels séparés
            let regions = [];
            let cultures = [];

            try {
                const regionsData = await agricultureApi.getRegions();
                regions = regionsData.regions || [];
            } catch (e) {
                console.warn("Could not fetch regions for info");
            }

            try {
                const culturesData = await agricultureApi.getCultures();
                cultures = culturesData.cultures || [];
            } catch (e) {
                console.warn("Could not fetch cultures for info");
            }

            return {
                regions: regions,
                cultures: cultures,
                seasons: [
                    { value: "Pluvieuse", label: "🌧️ Pluvieuse (Novembre - Mars)" },
                    { value: "Sèche", label: "☀️ Sèche (Avril - Octobre)" },
                    { value: "Froide", label: "❄️ Froide (Juin - Août)" }
                ],
                risks: ["Faible", "Moyen", "Élevé"],
                _fallback: true,
                timestamp: new Date().toISOString()
            };
        }
    },

    // ============================================
    // RÉGIONS
    // ============================================
    getRegions: () => apiClientWithRetry("/api/regions/list"),

    getRegionsLegacy: () => apiClientWithRetry("/api/regions"),

    getRegionDetails: (region) => apiClientWithRetry(`/api/regions/${region}`),

    getRegionClimate: (region, season) => apiClientWithRetry(`/api/regions/${region}/climate?season=${season}`),

    // ============================================
    // CULTURES
    // ============================================
    getCultures: () => apiClientWithRetry("/api/cultures"),

    // ============================================
    // PRÉDICTION
    // ============================================
    predict: (data) => apiClientWithRetry("/api/predict", {
        method: "POST",
        body: JSON.stringify(data)
    }),

    // ============================================
    // RECOMMANDATION
    // ============================================
    recommend: (data) => apiClientWithRetry("/api/recommend", {
        method: "POST",
        body: JSON.stringify(data)
    }),

    // ============================================
    // ANALYTICS
    // ============================================
    getStatistics: async () => {
        try {
            return await apiClientWithRetry("/api/analytics/statistics");
        } catch (error) {
            console.warn("Analytics service unavailable, using fallback data");
            return {
                summary: {
                    total_regions: 23,
                    total_cultures: 14,
                    total_surface_ha: 125000,
                    average_yield_t_ha: 3.5
                },
                risk_distribution: {
                    "Faible": 40,
                    "Moyen": 35,
                    "Élevé": 25
                },
                top_cultures_by_yield: {
                    "Riz": 5.2,
                    "Maïs": 4.8,
                    "Manioc": 4.5,
                    "Haricot": 3.8,
                    "Arachide": 3.2
                },
                top_regions_by_yield: {
                    "Alaotra Mangoro": 5.5,
                    "Analamanga": 4.2,
                    "Vakinankaratra": 3.8
                },
                season_stats: {
                    "Pluvieuse": { avg_yield: 4.5, total_surface: 50000, records: 150 },
                    "Sèche": { avg_yield: 2.8, total_surface: 45000, records: 120 },
                    "Froide": { avg_yield: 3.2, total_surface: 30000, records: 80 }
                },
                _fallback: true,
                timestamp: new Date().toISOString()
            };
        }
    },

    getDashboard: () => apiClientWithRetry("/api/analytics/dashboard"),
    getTrends: () => apiClientWithRetry("/api/analytics/trends"),
    getInsights: () => apiClientWithRetry("/api/analytics/insights"),

    // ============================================
    // WORKFLOW (TEMPORAL)
    // ============================================
    startWorkflow: (data) => apiClientWithRetry("/api/workflow/predict", {
        method: "POST",
        body: JSON.stringify(data)
    }),

    getWorkflowStatus: (workflowId) => apiClientWithRetry(`/api/workflow/status/${workflowId}`),

    getWorkflowResult: (workflowId) => apiClientWithRetry(`/api/workflow/result/${workflowId}`),

    cancelWorkflow: (workflowId) => apiClientWithRetry(`/api/workflow/cancel/${workflowId}`, {
        method: "POST"
    }),

    // ============================================
    // HEALTH CHECK
    // ============================================
    healthCheck: () => apiClientWithRetry("/health", {}, 1),

    getGatewayInfo: () => apiClientWithRetry("/")
};

export default agricultureApi;