// src/components/Dashboard.js
// VERSION CORRIGÉE AVEC MODÈLES ML ET ANALYTICS AVANCÉS

import React, { useState, useEffect } from "react";
import {
    FiBarChart2, FiTrendingUp, FiActivity,
    FiDownload, FiMapPin, FiPackage, FiCalendar, FiAlertCircle,
    FiRefreshCw, FiCornerDownRight, FiZap, FiShield, FiThermometer,
    FiDroplet, FiTruck, FiEye, FiClock, FiAward, FiCpu
} from "react-icons/fi";
import { Chart as ChartJS, ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, Title, PointElement, LineElement } from "chart.js";
import { Pie, Bar, Line } from "react-chartjs-2";
import agricultureApi from "../services/api";

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, Title, PointElement, LineElement);

const Dashboard = () => {
    // États principaux
    const [dashboard, setDashboard] = useState(null);
    const [statistics, setStatistics] = useState(null);
    const [trends, setTrends] = useState(null);
    const [insights, setInsights] = useState(null);
    const [mlPredictions, setMlPredictions] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [activeTab, setActiveTab] = useState("dashboard");
    const [selectedRegion, setSelectedRegion] = useState("");
    const [selectedCulture, setSelectedCulture] = useState("");
    const [regionDetails, setRegionDetails] = useState(null);
    const [cultureDetails, setCultureDetails] = useState(null);
    const [comparisonItems, setComparisonItems] = useState("");
    const [comparisonResult, setComparisonResult] = useState(null);
    const [comparisonType, setComparisonType] = useState("region");
    const [mlRegion, setMlRegion] = useState("");
    const [mlCulture, setMlCulture] = useState("");
    const [mlSeason, setMlSeason] = useState("Pluvieuse");
    const [mlPredictionResult, setMlPredictionResult] = useState(null);
    const [mlLoading, setMlLoading] = useState(false);
    const [lastUpdate, setLastUpdate] = useState(null);
    const [allCultures, setAllCultures] = useState([]);
    const [allRegions, setAllRegions] = useState([]);

    // Chargement initial
    useEffect(() => {
        loadAllAnalytics();
        loadMetadata();
    }, []);

    const loadMetadata = async () => {
        try {
            const info = await agricultureApi.getInfo();
            if (info) {
                setAllCultures(info.cultures || []);
                setAllRegions(info.regions || []);
            }
        } catch (err) {
            console.error("Erreur chargement métadonnées:", err);
        }
    };

    const loadAllAnalytics = async () => {
        setLoading(true);
        setError("");
        try {
            const [dashboardData, trendsData, insightsData, statsData] = await Promise.all([
                agricultureApi.getDashboard(),
                agricultureApi.getTrends(),
                agricultureApi.getInsights(),
                agricultureApi.getStatistics()
            ]);

            setDashboard(dashboardData);
            setTrends(trendsData);
            setInsights(insightsData);
            setStatistics(statsData);
            setLastUpdate(new Date().toLocaleString());

        } catch (err) {
            console.error("Erreur chargement analytics:", err);
            setError(err.message || "Erreur lors du chargement des données");
        } finally {
            setLoading(false);
        }
    };

    const loadRegionDetails = async (region) => {
        if (!region) return;
        setLoading(true);
        try {
            const data = await agricultureApi.getRegionDetails(region);
            setRegionDetails(data);
        } catch (err) {
            console.error("Erreur chargement région:", err);
            setError(`Impossible de charger les détails pour ${region}`);
        } finally {
            setLoading(false);
        }
    };

    const loadCultureDetails = async (culture) => {
        if (!culture) return;
        setLoading(true);
        try {
            const data = await agricultureApi.getCultureDetails(culture);
            setCultureDetails(data);
        } catch (err) {
            console.error("Erreur chargement culture:", err);
            setError(`Impossible de charger les détails pour ${culture}`);
        } finally {
            setLoading(false);
        }
    };

    const loadComparison = async () => {
        if (!comparisonItems) return;
        setLoading(true);
        try {
            const data = await agricultureApi.getComparison(comparisonType, comparisonItems);
            setComparisonResult(data);
        } catch (err) {
            console.error("Erreur comparaison:", err);
            setError("Erreur lors de la comparaison");
        } finally {
            setLoading(false);
        }
    };

    const loadMlPrediction = async () => {
        if (!mlRegion || !mlCulture) {
            setError("Veuillez sélectionner une région et une culture");
            return;
        }
        setMlLoading(true);
        try {
            // Appel à l'endpoint de prédiction ML du service analytics
            const response = await fetch(`http://localhost:8004/analytics/predict/${encodeURIComponent(mlRegion)}/${encodeURIComponent(mlCulture)}?season=${mlSeason}`, {
                headers: {
                    'Authorization': 'Bearer agriculture-secret-key-2024'
                }
            });
            if (response.ok) {
                const data = await response.json();
                setMlPredictionResult(data);
            } else {
                throw new Error("Erreur API");
            }
        } catch (err) {
            console.error("Erreur prédiction ML:", err);
            setError("Impossible d'obtenir la prédiction ML");
        } finally {
            setMlLoading(false);
        }
    };

    const refreshData = async () => {
        await loadAllAnalytics();
    };

    const exportData = async (format = 'json') => {
        try {
            const response = await fetch(`http://localhost:8004/analytics/export?format=${format}`, {
                headers: {
                    'Authorization': 'Bearer agriculture-secret-key-2024'
                }
            });
            if (response.ok) {
                if (format === 'json') {
                    const data = await response.json();
                    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `agriculture_data_${new Date().toISOString().slice(0, 19)}.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                } else {
                    const blob = await response.blob();
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `agriculture_data_${new Date().toISOString().slice(0, 19)}.${format}`;
                    a.click();
                    URL.revokeObjectURL(url);
                }
            }
        } catch (err) {
            console.error("Erreur export:", err);
            setError("Erreur lors de l'export des données");
        }
    };

    // Configuration des graphiques
    const topCulturesData = {
        labels: statistics?.top_cultures_by_yield ? Object.keys(statistics.top_cultures_by_yield) : [],
        datasets: [{
            label: "Rendement (t/ha)",
            data: statistics?.top_cultures_by_yield ? Object.values(statistics.top_cultures_by_yield) : [],
            backgroundColor: "rgba(45, 106, 79, 0.8)",
            borderRadius: 8,
            barPercentage: 0.7
        }]
    };

    const topRegionsData = {
        labels: statistics?.top_regions_by_yield ? Object.keys(statistics.top_regions_by_yield) : [],
        datasets: [{
            label: "Rendement (t/ha)",
            data: statistics?.top_regions_by_yield ? Object.values(statistics.top_regions_by_yield) : [],
            backgroundColor: "rgba(24, 90, 157, 0.8)",
            borderRadius: 8,
            barPercentage: 0.7
        }]
    };

    const topCulturesOptions = {
        responsive: true,
        maintainAspectRatio: true,
        plugins: { legend: { position: "top" } },
        scales: { y: { title: { display: true, text: "t/ha" } } }
    };

    const trendsChartData = {
        labels: trends?.labels || ["Pluvieuse", "Sèche", "Froide"],
        datasets: [{
            label: trends?.datasets?.[0]?.label || "Rendement moyen (t/ha)",
            data: trends?.datasets?.[0]?.data || [0, 0, 0],
            borderColor: "#185a9d",
            backgroundColor: "rgba(24, 90, 157, 0.1)",
            fill: true,
            tension: 0.4,
            pointRadius: 6,
            pointHoverRadius: 8,
            pointBackgroundColor: "#2d6a4f"
        }]
    };

    const trendsOptions = {
        responsive: true,
        maintainAspectRatio: true,
        plugins: {
            tooltip: { callbacks: { label: (ctx) => `${ctx.raw} t/ha` } },
            legend: { position: "top" }
        }
    };

    if (loading && !dashboard) {
        return (
            <div className="loading-container">
                <div className="spinner"></div>
                <p>Chargement des données analytiques...</p>
            </div>
        );
    }

    return (
        <div className="dashboard-container">
            {/* En-tête */}
            <div className="dashboard-header">
                <div>
                    <h1>📊 Analytics & Statistiques</h1>
                    <p>Visualisez les performances agricoles à Madagascar avec les modèles ML</p>
                    {lastUpdate && (
                        <p className="update-info">
                            <FiClock /> Dernière mise à jour: {lastUpdate}
                        </p>
                    )}
                </div>
                <div className="header-actions">
                    <button className="btn-outline" onClick={() => exportData('json')}>
                        <FiDownload /> JSON
                    </button>
                    <button className="btn-outline" onClick={() => exportData('csv')}>
                        <FiDownload /> CSV
                    </button>
                    <button className="btn-primary" onClick={refreshData}>
                        <FiRefreshCw /> Rafraîchir
                    </button>
                </div>
            </div>

            {/* Indicateur ML */}
            {statistics?.ml_status?.models_loaded && (
                <div className="ml-badge">
                    <FiCpu /> Modèles RandomForest actifs - Prédictions disponibles
                </div>
            )}

            {/* Onglets */}
            <div className="tabs">
                <button className={activeTab === "dashboard" ? "tab-active" : "tab"} onClick={() => setActiveTab("dashboard")}>
                    <FiBarChart2 /> Tableau de bord
                </button>
                <button className={activeTab === "ml-predict" ? "tab-active" : "tab"} onClick={() => setActiveTab("ml-predict")}>
                    <FiCpu /> Prédictions ML
                </button>
                <button className={activeTab === "regions" ? "tab-active" : "tab"} onClick={() => setActiveTab("regions")}>
                    <FiMapPin /> Régions
                </button>
                <button className={activeTab === "cultures" ? "tab-active" : "tab"} onClick={() => setActiveTab("cultures")}>
                    <FiPackage /> Cultures
                </button>
                <button className={activeTab === "trends" ? "tab-active" : "tab"} onClick={() => setActiveTab("trends")}>
                    <FiTrendingUp /> Tendances
                </button>
                <button className={activeTab === "compare" ? "tab-active" : "tab"} onClick={() => setActiveTab("compare")}>
                    <FiCornerDownRight /> Comparer
                </button>
                <button className={activeTab === "insights" ? "tab-active" : "tab"} onClick={() => setActiveTab("insights")}>
                    <FiZap /> Insights
                </button>
            </div>

            {/* Cartes KPI */}
            {dashboard?.cards && (
                <div className="stats-grid">
                    <div className="stat-card">
                        <div className="stat-icon">🌍</div>
                        <div className="stat-info">
                            <div className="stat-value">{dashboard.cards.total_regions || 0}</div>
                            <div className="stat-label">Régions</div>
                        </div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-icon">🌾</div>
                        <div className="stat-info">
                            <div className="stat-value">{dashboard.cards.total_cultures || 0}</div>
                            <div className="stat-label">Cultures</div>
                        </div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-icon">📐</div>
                        <div className="stat-info">
                            <div className="stat-value">{(dashboard.cards.total_surface_ha || 0).toLocaleString()}</div>
                            <div className="stat-label">Surface (ha)</div>
                        </div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-icon">📈</div>
                        <div className="stat-info">
                            <div className="stat-value">{dashboard.cards.average_yield || 0}</div>
                            <div className="stat-label">Rendement moyen (t/ha)</div>
                        </div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-icon">⚠️</div>
                        <div className="stat-info">
                            <div className="stat-value" style={{ color: "#e63946" }}>{dashboard.cards.high_risk_percent || 0}%</div>
                            <div className="stat-label">Risque élevé</div>
                        </div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-icon">✅</div>
                        <div className="stat-info">
                            <div className="stat-value" style={{ color: "#2ecc71" }}>{dashboard.cards.low_risk_percent || 0}%</div>
                            <div className="stat-label">Risque faible</div>
                        </div>
                    </div>
                </div>
            )}

            {/* Alertes */}
            {dashboard?.alerts && dashboard.alerts.length > 0 && (
                <div className="alerts-card">
                    <div className="alerts-header"><FiAlertCircle /> Alertes</div>
                    <ul>
                        {dashboard.alerts.map((alert, idx) => (
                            <li key={idx}>{alert}</li>
                        ))}
                    </ul>
                </div>
            )}

            {/* Contenu des onglets */}
            {activeTab === "dashboard" && (
                <div className="charts-grid">
                    <div className="chart-card">
                        <div className="chart-title"><FiBarChart2 /> Top cultures par rendement</div>
                        <Bar data={topCulturesData} options={topCulturesOptions} />
                    </div>
                    <div className="chart-card">
                        <div className="chart-title"><FiBarChart2 /> Top régions par rendement</div>
                        <Bar data={topRegionsData} options={topCulturesOptions} />
                    </div>
                    <div className="chart-card">
                        <div className="chart-title"><FiTrendingUp /> Tendances saisonnières</div>
                        <Line data={trendsChartData} options={trendsOptions} />
                        {trends?.best_season && (
                            <div className="best-season">🌟 Meilleure saison: <strong>{trends.best_season}</strong></div>
                        )}
                    </div>
                </div>
            )}

            {/* Onglet Prédictions ML */}
            {activeTab === "ml-predict" && (
                <div className="card">
                    <div className="card-title"><FiCpu /> Prédictions avec RandomForest</div>

                    <div className="ml-form">
                        <select className="form-select" value={mlRegion} onChange={(e) => setMlRegion(e.target.value)}>
                            <option value="">Sélectionner une région</option>
                            {allRegions.map(region => (
                                <option key={region} value={region}>{region}</option>
                            ))}
                        </select>

                        <select className="form-select" value={mlCulture} onChange={(e) => setMlCulture(e.target.value)}>
                            <option value="">Sélectionner une culture</option>
                            {allCultures.map(culture => (
                                <option key={culture} value={culture}>{culture}</option>
                            ))}
                        </select>

                        <select className="form-select" value={mlSeason} onChange={(e) => setMlSeason(e.target.value)}>
                            <option value="Pluvieuse">🌧️ Pluvieuse</option>
                            <option value="Sèche">☀️ Sèche</option>
                            <option value="Froide">❄️ Froide</option>
                        </select>

                        <button className="btn-primary" onClick={loadMlPrediction} disabled={mlLoading}>
                            {mlLoading ? "Prédiction..." : "Prédire"}
                        </button>
                    </div>

                    {mlPredictionResult && (
                        <div className="ml-result">
                            <h3>Résultat de la prédiction</h3>
                            <div className="ml-stats">
                                <div className="ml-stat">
                                    <span className="ml-label">Rendement prédit</span>
                                    <span className="ml-value">{mlPredictionResult.prediction?.predicted_yield || 0} t/ha</span>
                                </div>
                                <div className="ml-stat">
                                    <span className="ml-label">Risque</span>
                                    <span className={`ml-value risk-${mlPredictionResult.prediction?.risk?.toLowerCase()}`}>
                                        {mlPredictionResult.prediction?.risk || "Moyen"}
                                    </span>
                                </div>
                                <div className="ml-stat">
                                    <span className="ml-label">Confiance</span>
                                    <span className="ml-value">{(mlPredictionResult.prediction?.confidence * 100).toFixed(0)}%</span>
                                </div>
                            </div>
                            <div className="ml-reason">{mlPredictionResult.prediction?.reason}</div>

                            {mlPredictionResult.historical_comparison && (
                                <div className="ml-comparison">
                                    <strong>📊 Comparaison avec données historiques:</strong>
                                    <div>Moyenne historique: {mlPredictionResult.historical_comparison.avg_yield} t/ha</div>
                                    <div>Échantillons: {mlPredictionResult.historical_comparison.samples}</div>
                                </div>
                            )}

                            {mlPredictionResult.culture_potential && (
                                <div className="ml-potential">
                                    <strong>🌱 Potentiel de {mlPredictionResult.culture}:</strong>
                                    <div>Rendement de base: {mlPredictionResult.culture_potential.base_yield} t/ha</div>
                                    <div>Température idéale: {mlPredictionResult.culture_potential.temp_range?.min}°C - {mlPredictionResult.culture_potential.temp_range?.max}°C</div>
                                    <div>Pluie minimale: {mlPredictionResult.culture_potential.rain_min} mm</div>
                                    <div>Sols adaptés: {mlPredictionResult.culture_potential.soil_types?.join(", ")}</div>
                                </div>
                            )}

                            <div className="ml-recommendation">
                                <FiAward /> Niveau de recommandation: <strong>{mlPredictionResult.recommendation_level}</strong>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Onglet Régions - simplifié */}
            {activeTab === "regions" && (
                <div className="card">
                    <div className="card-title"><FiMapPin /> Analyse des régions</div>
                    <div className="selector-group">
                        <select className="form-select" value={selectedRegion} onChange={(e) => setSelectedRegion(e.target.value)}>
                            <option value="">Choisir une région</option>
                            {allRegions.map(region => (
                                <option key={region} value={region}>{region}</option>
                            ))}
                        </select>
                        <button className="btn-primary" onClick={() => loadRegionDetails(selectedRegion)} disabled={!selectedRegion}>
                            <FiEye /> Analyser
                        </button>
                    </div>

                    {regionDetails && (
                        <div className="region-details">
                            <h3>📍 {regionDetails.region}</h3>
                            <div className="stats-mini-grid">
                                <div><strong>Rendement moyen:</strong> {regionDetails.summary?.average_yield} t/ha</div>
                                <div><strong>Surface totale:</strong> {regionDetails.summary?.total_surface_ha?.toLocaleString()} ha</div>
                                <div><strong>Production:</strong> {regionDetails.summary?.total_production?.toLocaleString()} t</div>
                                <div><strong>Risque dominant:</strong> {regionDetails.summary?.dominant_risk}</div>
                            </div>
                            <div className="climate-info">
                                <FiThermometer /> {regionDetails.summary?.average_temp}°C |
                                <FiDroplet /> {regionDetails.summary?.average_rain} mm |
                                <FiPackage /> {regionDetails.summary?.dominant_soil}
                            </div>
                            {regionDetails.top_cultures && (
                                <div>
                                    <strong>🌾 Top cultures:</strong>
                                    <ul>
                                        {Object.entries(regionDetails.top_cultures).slice(0, 5).map(([culture, yieldVal]) => (
                                            <li key={culture}>{culture}: {yieldVal} t/ha</li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* Onglet Cultures - simplifié */}
            {activeTab === "cultures" && (
                <div className="card">
                    <div className="card-title"><FiPackage /> Analyse des cultures</div>
                    <div className="selector-group">
                        <select className="form-select" value={selectedCulture} onChange={(e) => setSelectedCulture(e.target.value)}>
                            <option value="">Choisir une culture</option>
                            {allCultures.map(culture => (
                                <option key={culture} value={culture}>{culture}</option>
                            ))}
                        </select>
                        <button className="btn-primary" onClick={() => loadCultureDetails(selectedCulture)} disabled={!selectedCulture}>
                            <FiEye /> Analyser
                        </button>
                    </div>

                    {cultureDetails && (
                        <div className="culture-details">
                            <h3>🌾 {cultureDetails.culture}</h3>
                            <div className="stats-mini-grid">
                                <div><strong>Rendement moyen:</strong> {cultureDetails.summary?.average_yield} t/ha</div>
                                <div><strong>Surface:</strong> {cultureDetails.summary?.total_surface_ha?.toLocaleString()} ha</div>
                                <div><strong>Taux de succès:</strong> {cultureDetails.summary?.success_rate}%</div>
                                <div><strong>Meilleure région:</strong> {cultureDetails.summary?.best_region}</div>
                            </div>
                            {cultureDetails.regional_performance && (
                                <div>
                                    <strong>📍 Performance par région:</strong>
                                    <ul>
                                        {Object.entries(cultureDetails.regional_performance).slice(0, 5).map(([region, yieldVal]) => (
                                            <li key={region}>{region}: {yieldVal} t/ha</li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* Onglet Tendances */}
            {activeTab === "trends" && (
                <div className="card">
                    <div className="card-title"><FiTrendingUp /> Tendances saisonnières</div>
                    <Line data={trendsChartData} options={trendsOptions} />
                    {trends?.best_season && (
                        <div className="best-season-detail">
                            <FiZap /> Meilleure saison: <strong>{trends.best_season}</strong>
                            <p className="season-info">
                                {trends.best_season === "Pluvieuse"
                                    ? "🌧️ La saison des pluies offre les meilleurs rendements"
                                    : trends.best_season === "Sèche"
                                        ? "☀️ La saison sèche nécessite une irrigation adaptée"
                                        : "❄️ La saison fraîche est idéale pour la pomme de terre"}
                            </p>
                        </div>
                    )}
                </div>
            )}

            {/* Onglet Comparaison - simplifié */}
            {activeTab === "compare" && (
                <div className="card">
                    <div className="card-title"><FiCornerDownRight /> Comparaison</div>
                    <div className="compare-form">
                        <select className="form-select" value={comparisonType} onChange={(e) => setComparisonType(e.target.value)} style={{ width: "150px" }}>
                            <option value="region">Régions</option>
                            <option value="culture">Cultures</option>
                            <option value="season">Saisons</option>
                        </select>
                        <input type="text" className="form-input"
                            placeholder={`Ex: ${comparisonType === "region" ? "Androy,Sava,Alaotra" : comparisonType === "culture" ? "Riz,Mais,Manioc" : "Pluvieuse,Sèche,Froide"}`}
                            value={comparisonItems} onChange={(e) => setComparisonItems(e.target.value)} />
                        <button className="btn-primary" onClick={loadComparison}>Comparer</button>
                    </div>

                    {comparisonResult && (
                        <div>
                            {comparisonResult.comparisons?.map((item, idx) => (
                                <div key={idx} className="comparison-item">
                                    <div className="comparison-header">{item.name}</div>
                                    <div className="comparison-stats">
                                        <span>Rendement: <strong>{item.avg_yield} t/ha</strong></span>
                                        <span>Risque élevé: <strong>{item.risk_high_percent}%</strong></span>
                                    </div>
                                    {item.best_culture && <div>🌾 Meilleure culture: {item.best_culture}</div>}
                                    {item.best_region && <div>📍 Meilleure région: {item.best_region}</div>}
                                </div>
                            ))}
                            {comparisonResult.best_overall && (
                                <div className="best-overall">
                                    🏆 Meilleur {comparisonResult.type}: <strong>{comparisonResult.best_overall.name}</strong> ({comparisonResult.best_overall.avg_yield} t/ha)
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* Onglet Insights */}
            {activeTab === "insights" && insights && (
                <div className="card">
                    <div className="card-title"><FiZap /> Insights intelligents</div>

                    {insights.insights?.length > 0 && (
                        <div className="insights-list">
                            {insights.insights.map((insight, idx) => (
                                <div key={idx} className="insight-item">💡 {insight}</div>
                            ))}
                        </div>
                    )}

                    {insights.recommendations?.length > 0 && (
                        <div className="recommendations-list">
                            <h4>🎯 Recommandations</h4>
                            {insights.recommendations.map((rec, idx) => (
                                <div key={idx} className="recommendation-item"><FiTruck /> {rec}</div>
                            ))}
                        </div>
                    )}

                    {insights.warnings?.length > 0 && (
                        <div className="warnings-list">
                            <h4>⚠️ Avertissements</h4>
                            {insights.warnings.map((warning, idx) => (
                                <div key={idx} className="warning-item"><FiAlertCircle /> {warning}</div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            <style>{`
                .dashboard-container { max-width: 1400px; margin: 0 auto; padding: 20px; }
                .dashboard-header { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; margin-bottom: 24px; }
                .dashboard-header h1 { font-size: 28px; font-weight: 700; color: #1a1a2e; margin: 0; }
                .dashboard-header p { color: #666; margin-top: 4px; }
                .update-info { font-size: 11px; color: #999; margin-top: 4px; display: flex; align-items: center; gap: 4px; }
                .header-actions { display: flex; gap: 12px; }
                .ml-badge { background: linear-gradient(135deg, #667eea, #764ba2); color: white; padding: 8px 16px; border-radius: 20px; margin-bottom: 20px; display: inline-flex; align-items: center; gap: 8px; font-size: 13px; }
                .spinner { width: 48px; height: 48px; border: 3px solid #f3f3f3; border-top: 3px solid #2c5f2d; border-radius: 50%; animation: spin 1s linear infinite; margin: 0 auto 20px; }
                @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
                .loading-container { text-align: center; padding: 60px; }
                .tabs { display: flex; gap: 8px; margin-bottom: 24px; border-bottom: 1px solid #e0e0e0; padding-bottom: 8px; flex-wrap: wrap; }
                .tab, .tab-active { padding: 8px 20px; border: none; border-radius: 20px; cursor: pointer; font-weight: 500; transition: all 0.2s; display: flex; align-items: center; gap: 6px; }
                .tab { background: transparent; color: #666; }
                .tab-active { background: #2c5f2d; color: white; }
                .stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 16px; margin-bottom: 24px; }
                .stat-card { background: white; border-radius: 16px; padding: 20px; display: flex; align-items: center; gap: 16px; box-shadow: 0 2px 8px rgba(0,0,0,0.05); border: 1px solid #e0e0e0; transition: transform 0.2s; }
                .stat-card:hover { transform: translateY(-2px); box-shadow: 0 4px 12px rgba(0,0,0,0.1); }
                .stat-icon { font-size: 32px; }
                .stat-value { font-size: 28px; font-weight: 700; color: #1a1a2e; }
                .stat-label { font-size: 12px; color: #999; margin-top: 4px; }
                .alerts-card { background: #fff3cd; border-radius: 12px; padding: 16px; margin-bottom: 24px; border-left: 4px solid #ffc107; }
                .alerts-header { display: flex; align-items: center; gap: 8px; font-weight: 600; color: #856404; margin-bottom: 8px; }
                .alerts-card ul { margin: 0; padding-left: 20px; color: #856404; }
                .charts-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(400px, 1fr)); gap: 24px; }
                .chart-card, .card { background: white; border-radius: 16px; padding: 24px; box-shadow: 0 2px 8px rgba(0,0,0,0.05); border: 1px solid #e0e0e0; }
                .chart-title, .card-title { font-size: 16px; font-weight: 600; margin-bottom: 20px; display: flex; align-items: center; gap: 8px; color: #333; }
                .best-season { margin-top: 12px; text-align: center; font-size: 12px; color: #666; }
                .ml-form { display: flex; gap: 16px; flex-wrap: wrap; margin-bottom: 24px; }
                .form-select, .form-input { padding: 10px 14px; border: 1px solid #ddd; border-radius: 10px; font-size: 14px; flex: 1; min-width: 150px; }
                .form-select:focus, .form-input:focus { outline: none; border-color: #2c5f2d; }
                .btn-primary, .btn-outline { padding: 10px 20px; border-radius: 10px; font-weight: 500; cursor: pointer; transition: all 0.2s; border: none; }
                .btn-primary { background: #2c5f2d; color: white; }
                .btn-primary:hover { background: #1b4332; transform: translateY(-1px); }
                .btn-outline { background: transparent; border: 1px solid #ddd; color: #666; }
                .btn-outline:hover { background: #f5f5f5; }
                .ml-result { background: linear-gradient(135deg, #f8f9fa, #e9ecef); border-radius: 16px; padding: 20px; margin-top: 20px; }
                .ml-result h3 { margin: 0 0 16px 0; font-size: 18px; }
                .ml-stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-bottom: 16px; }
                .ml-stat { text-align: center; padding: 12px; background: white; border-radius: 12px; }
                .ml-label { display: block; font-size: 12px; color: #666; margin-bottom: 4px; }
                .ml-value { font-size: 24px; font-weight: 700; color: #2c5f2d; }
                .risk-faible { color: #2ecc71; }
                .risk-moyen { color: #ffb703; }
                .risk-élevé { color: #e63946; }
                .ml-reason { padding: 12px; background: white; border-radius: 12px; margin-bottom: 16px; font-size: 14px; }
                .ml-comparison, .ml-potential, .ml-recommendation { padding: 12px; background: white; border-radius: 12px; margin-top: 12px; font-size: 14px; }
                .ml-recommendation { background: #2d6a4f; color: white; text-align: center; }
                .selector-group, .compare-form { display: flex; gap: 16px; margin-bottom: 20px; flex-wrap: wrap; }
                .stats-mini-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; margin: 16px 0; }
                .climate-info { padding: 12px; background: #f0f4f8; border-radius: 10px; margin: 16px 0; display: flex; gap: 16px; justify-content: center; }
                .comparison-item { padding: 16px; background: #f8f9fa; border-radius: 12px; margin-bottom: 12px; }
                .comparison-header { font-weight: 600; font-size: 16px; margin-bottom: 8px; }
                .comparison-stats { display: flex; gap: 20px; margin-bottom: 8px; }
                .best-overall { margin-top: 20px; padding: 16px; background: linear-gradient(135deg, #2d6a4f, #1b4332); border-radius: 12px; color: white; text-align: center; }
                .insights-list, .recommendations-list, .warnings-list { margin-bottom: 20px; }
                .insight-item, .recommendation-item, .warning-item { padding: 12px; border-radius: 10px; margin-bottom: 8px; }
                .insight-item { background: #e3f2fd; }
                .recommendation-item { background: #e8f5e9; display: flex; align-items: center; gap: 8px; }
                .warning-item { background: #ffebee; display: flex; align-items: center; gap: 8px; }
                @media (max-width: 768px) {
                    .dashboard-header { flex-direction: column; align-items: flex-start; gap: 16px; }
                    .stats-grid { grid-template-columns: repeat(2, 1fr); }
                    .charts-grid { grid-template-columns: 1fr; }
                    .ml-stats { grid-template-columns: 1fr; }
                }
            `}</style>
        </div>
    );
};

export default Dashboard;