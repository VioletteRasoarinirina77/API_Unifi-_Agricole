// src/components/Recommendation.js
import React, { useState, useEffect } from "react";
import { FiMapPin, FiCalendar, FiThumbsUp, FiTrendingUp, FiAward, FiCheckCircle, FiRefreshCw } from "react-icons/fi";
// Ajout de FiRefreshCw dans les imports
import agricultureApi from "../services/api";

const Recommendation = ({ regions }) => {
    const [formData, setFormData] = useState({
        region: "",
        season: "Pluvieuse",
        limit: 5,
        min_yield: null,
        exclude_high_risk: false
    });
    const [recommendations, setRecommendations] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [availableRegions, setAvailableRegions] = useState(regions);

    useEffect(() => {
        if (availableRegions.length === 0) {
            loadRegions();
        }
    }, []);

    const loadRegions = async () => {
        try {
            const data = await agricultureApi.getRegions();
            setAvailableRegions(data.regions || []);
        } catch (error) {
            console.error("Erreur chargement régions:", error);
            setAvailableRegions(["Alaotra Mangoro", "Analamanga", "Vakinankaratra", "Boeny", "Menabe", "Androy"]);
        }
    };

    const handleRecommend = async () => {
        if (!formData.region) {
            setError("Veuillez sélectionner une région");
            return;
        }

        setLoading(true);
        setError("");
        setRecommendations(null);

        try {
            const payload = {
                region: formData.region,
                season: formData.season,
                limit: formData.limit
            };
            if (formData.min_yield) payload.min_yield = formData.min_yield;
            if (formData.exclude_high_risk) payload.exclude_high_risk = true;

            const data = await agricultureApi.recommend(payload);
            setRecommendations(data);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleReset = () => {
        setFormData({
            region: "",
            season: "Pluvieuse",
            limit: 5,
            min_yield: null,
            exclude_high_risk: false
        });
        setRecommendations(null);
        setError("");
    };

    const getRiskColor = (risk) => {
        switch (risk) {
            case "Faible": return "#2ecc71";
            case "Moyen": return "#ffb703";
            case "Élevé": return "#e63946";
            default: return "#666";
        }
    };

    const getRiskIcon = (risk) => {
        switch (risk) {
            case "Faible": return "✅";
            case "Moyen": return "⚠️";
            case "Élevé": return "🔴";
            default: return "📊";
        }
    };

    return (
        <div>
            <div style={{ marginBottom: "32px" }}>
                <h1 style={{ fontSize: "28px", fontWeight: "700", color: "var(--gray-800)" }}>
                    🎯 Recommandation de Cultures
                </h1>
                <p style={{ color: "var(--gray-600)", marginTop: "8px" }}>
                    Découvrez les cultures les plus adaptées à votre région et saison
                </p>
            </div>

            <div className="card">
                <div className="card-title">
                    <span className="card-title-icon">🌱</span>
                    <span>Critères de recommandation</span>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "24px" }}>
                    <div className="form-group">
                        <label className="form-label">
                            <FiMapPin style={{ marginRight: "6px", verticalAlign: "middle" }} />
                            Région
                        </label>
                        <select
                            className="form-select"
                            value={formData.region}
                            onChange={e => setFormData({ ...formData, region: e.target.value })}
                        >
                            <option value="">Sélectionner une région</option>
                            {availableRegions.map(r => (
                                <option key={r} value={r}>{r}</option>
                            ))}
                        </select>
                    </div>

                    <div className="form-group">
                        <label className="form-label">
                            <FiCalendar style={{ marginRight: "6px", verticalAlign: "middle" }} />
                            Saison
                        </label>
                        <select
                            className="form-select"
                            value={formData.season}
                            onChange={e => setFormData({ ...formData, season: e.target.value })}
                        >
                            <option value="Pluvieuse">🌧️ Pluvieuse (Novembre - Mars)</option>
                            <option value="Sèche">☀️ Sèche (Avril - Octobre)</option>
                            <option value="Froide">❄️ Froide (Juin - Août)</option>
                        </select>
                    </div>

                    <div className="form-group">
                        <label className="form-label">
                            <FiTrendingUp style={{ marginRight: "6px", verticalAlign: "middle" }} />
                            Nombre de recommandations
                        </label>
                        <input
                            type="number"
                            className="form-input"
                            value={formData.limit}
                            onChange={e => setFormData({ ...formData, limit: parseInt(e.target.value) || 5 })}
                            min="1"
                            max="10"
                        />
                    </div>

                    <div className="form-group">
                        <label className="form-label">
                            <FiAward style={{ marginRight: "6px", verticalAlign: "middle" }} />
                            Rendement minimum (t/ha)
                        </label>
                        <input
                            type="number"
                            className="form-input"
                            value={formData.min_yield || ""}
                            onChange={e => setFormData({ ...formData, min_yield: e.target.value ? parseFloat(e.target.value) : null })}
                            placeholder="Optionnel"
                            step="0.5"
                            min="0"
                        />
                    </div>
                </div>

                <div style={{ marginBottom: "20px" }}>
                    <label className="form-label" style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
                        <input
                            type="checkbox"
                            checked={formData.exclude_high_risk}
                            onChange={e => setFormData({ ...formData, exclude_high_risk: e.target.checked })}
                            style={{ width: "18px", height: "18px", cursor: "pointer" }}
                        />
                        <span>Exclure les cultures à risque élevé</span>
                    </label>
                </div>

                <div className="btn-group">
                    <button className="btn btn-primary" onClick={handleRecommend} disabled={loading}>
                        {loading ? "🔍 Recherche en cours..." : "🎯 Recommander"}
                    </button>
                    <button className="btn btn-outline" onClick={handleReset}>
                        <FiRefreshCw style={{ marginRight: "6px" }} />
                        Réinitialiser
                    </button>
                </div>

                {error && (
                    <div style={{ marginTop: "20px", padding: "16px", background: "#ffebee", borderRadius: "12px", color: "#c62828" }}>
                        ❌ {error}
                    </div>
                )}

                {loading && (
                    <div style={{ marginTop: "30px", textAlign: "center" }}>
                        <div className="spinner" style={{ margin: "0 auto" }}></div>
                        <p style={{ marginTop: "16px", color: "var(--gray-600)" }}>Analyse des cultures en cours...</p>
                    </div>
                )}

                {recommendations && recommendations.recommendations && recommendations.recommendations.length > 0 && (
                    <div className="result-card" style={{ marginTop: "30px" }}>
                        <div className="result-title">
                            <FiThumbsUp />
                            <span>Top {recommendations.recommendations.length} cultures recommandées</span>
                        </div>

                        <div className="recommend-list">
                            {recommendations.recommendations.map((rec, idx) => (
                                <div key={idx} className="recommend-item">
                                    <div className="recommend-rank">{idx + 1}</div>
                                    <div className="recommend-content">
                                        <div className="recommend-name">{rec.culture}</div>
                                        <div className="recommend-meta">
                                            <span className="recommend-badge">
                                                📊 {rec.expected_yield} t/ha
                                            </span>
                                            <span className="recommend-badge" style={{ background: `${getRiskColor(rec.risk)}20`, color: getRiskColor(rec.risk) }}>
                                                {getRiskIcon(rec.risk)} {rec.risk}
                                            </span>
                                            {rec.adapted && (
                                                <span className="recommend-badge" style={{ background: "#2ecc7120", color: "#2ecc71" }}>
                                                    ✅ Adaptée
                                                </span>
                                            )}
                                        </div>
                                        <div style={{ fontSize: "12px", color: "var(--gray-500)", marginTop: "8px" }}>
                                            {rec.reason || `Rendement moyen de ${rec.expected_yield} t/ha en saison ${formData.season}`}
                                        </div>
                                    </div>
                                    <div style={{ textAlign: "right" }}>
                                        <div style={{ fontSize: "24px", fontWeight: "700", color: "var(--primary)" }}>
                                            {Math.round(rec.confidence * 100)}%
                                        </div>
                                        <div style={{ fontSize: "10px", color: "var(--gray-500)" }}>confiance</div>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {recommendations.best_culture && (
                            <div style={{ marginTop: "20px", padding: "16px", background: "linear-gradient(135deg, #2d6a4f10, #40916c10)", borderRadius: "12px", textAlign: "center" }}>
                                <FiCheckCircle style={{ color: "var(--success)", marginRight: "8px", verticalAlign: "middle" }} />
                                <strong>🏆 Meilleure culture recommandée : {recommendations.best_culture}</strong>
                            </div>
                        )}

                        {recommendations.metadata && (
                            <div style={{ marginTop: "16px", padding: "12px", background: "var(--gray-50)", borderRadius: "10px", fontSize: "12px", color: "var(--gray-500)" }}>
                                📊 Rendement moyen du top 5 : {recommendations.metadata.avg_yield_top5} t/ha
                            </div>
                        )}
                    </div>
                )}

                {recommendations && recommendations.recommendations && recommendations.recommendations.length === 0 && (
                    <div className="result-card" style={{ marginTop: "30px", textAlign: "center" }}>
                        <p>😔 Aucune culture trouvée avec les critères sélectionnés</p>
                        <button className="btn btn-outline" onClick={handleReset} style={{ marginTop: "16px" }}>
                            Modifier les critères
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Recommendation;