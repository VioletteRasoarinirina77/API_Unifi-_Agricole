// src/components/Analytics.js
// VERSION CORRIGÉE ET AMÉLIORÉE

import React, { useState, useEffect } from "react";
import {
    FiBarChart2, FiPieChart, FiTrendingUp, FiActivity,
    FiDownload, FiMapPin, FiPackage, FiCalendar, FiAlertCircle,
    FiRefreshCw, FiCornerDownRight, FiZap, FiShield, FiThermometer,
    FiDroplet, FiTruck, FiEye, FiClock
} from "react-icons/fi";
import { Chart as ChartJS, ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, Title, PointElement, LineElement } from "chart.js";
import { Pie, Bar, Line } from "react-chartjs-2";
import agricultureApi from "../services/api";

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, Title, PointElement, LineElement);

const Analytics = () => {
    // États
    const [dashboard, setDashboard] = useState(null);
    const [statistics, setStatistics] = useState(null);
    const [trends, setTrends] = useState(null);
    const [insights, setInsights] = useState(null);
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
    const [lastUpdate, setLastUpdate] = useState(null);

    // Chargement initial
    useEffect(() => {
        loadAllAnalytics();
    }, []);

    const loadAllAnalytics = async () => {
        setLoading(true);
        setError("");
        try {
            const [dashboardData, trendsData, insightsData] = await Promise.all([
                agricultureApi.getDashboard(),
                agricultureApi.getTrends(),
                agricultureApi.getInsights()
            ]);

            setDashboard(dashboardData);
            setTrends(trendsData);
            setInsights(insightsData);
            setLastUpdate(new Date().toLocaleString());

            // Charger aussi les stats générales
            const statsData = await agricultureApi.getStatistics();
            setStatistics(statsData);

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

    const refreshData = async () => {
        await loadAllAnalytics();
    };

    // Configuration des graphiques
    const riskChartData = {
        labels: dashboard?.charts?.risk_distribution ? Object.keys(dashboard.charts.risk_distribution) : [],
        datasets: [{
            data: dashboard?.charts?.risk_distribution ? Object.values(dashboard.charts.risk_distribution) : [],
            backgroundColor: ["#2ecc71", "#ffb703", "#e63946"],
            borderWidth: 0,
            hoverOffset: 10
        }]
    };

    const riskChartOptions = {
        responsive: true,
        maintainAspectRatio: true,
        plugins: {
            legend: { position: "bottom", labels: { font: { size: 11 } } },
            tooltip: { callbacks: { label: (ctx) => `${ctx.label}: ${ctx.raw}` } }
        }
    };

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

    const trendsData = {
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
            <div className="loading-container" style={{ display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", height: "400px" }}>
                <div className="spinner" style={{ width: "48px", height: "48px", border: "3px solid #f3f3f3", borderTop: "3px solid #2c5f2d", borderRadius: "50%", animation: "spin 1s linear infinite" }}></div>
                <p style={{ marginTop: "20px", color: "var(--gray-600)" }}>Chargement des données analytiques...</p>
            </div>
        );
    }

    if (error && !dashboard) {
        return (
            <div className="card" style={{ textAlign: "center", padding: "40px" }}>
                <FiAlertCircle style={{ fontSize: "48px", color: "#e63946", marginBottom: "16px" }} />
                <p style={{ color: "var(--danger)", marginBottom: "16px" }}>❌ {error}</p>
                <button className="btn btn-primary" onClick={refreshData}>
                    <FiRefreshCw style={{ marginRight: "8px" }} />
                    Réessayer
                </button>
            </div>
        );
    }

    return (
        <div>
            {/* En-tête */}
            <div style={{ marginBottom: "24px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "16px" }}>
                <div>
                    <h1 style={{ fontSize: "28px", fontWeight: "700", color: "var(--gray-800)" }}>
                        📊 Analytics & Statistiques
                    </h1>
                    <p style={{ color: "var(--gray-600)", marginTop: "4px" }}>
                        Visualisez les performances agricoles à Madagascar
                    </p>
                    {lastUpdate && (
                        <p style={{ fontSize: "11px", color: "var(--gray-400)", marginTop: "4px" }}>
                            <FiClock style={{ marginRight: "4px", verticalAlign: "middle" }} />
                            Dernière mise à jour: {lastUpdate}
                        </p>
                    )}
                </div>
                <button className="btn btn-outline" onClick={refreshData} style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <FiRefreshCw />
                    Rafraîchir
                </button>
            </div>

            {/* Onglets */}
            <div style={{ display: "flex", gap: "8px", marginBottom: "24px", borderBottom: "1px solid var(--gray-200)", paddingBottom: "8px", flexWrap: "wrap" }}>
                <button
                    onClick={() => setActiveTab("dashboard")}
                    style={{ padding: "8px 16px", background: activeTab === "dashboard" ? "#2c5f2d" : "transparent", color: activeTab === "dashboard" ? "white" : "var(--gray-600)", border: "none", borderRadius: "20px", cursor: "pointer", fontWeight: "500", transition: "all 0.2s" }}
                >
                    <FiBarChart2 style={{ marginRight: "6px", verticalAlign: "middle" }} />
                    Tableau de bord
                </button>
                <button
                    onClick={() => setActiveTab("regions")}
                    style={{ padding: "8px 16px", background: activeTab === "regions" ? "#2c5f2d" : "transparent", color: activeTab === "regions" ? "white" : "var(--gray-600)", border: "none", borderRadius: "20px", cursor: "pointer", fontWeight: "500" }}
                >
                    <FiMapPin style={{ marginRight: "6px", verticalAlign: "middle" }} />
                    Régions
                </button>
                <button
                    onClick={() => setActiveTab("cultures")}
                    style={{ padding: "8px 16px", background: activeTab === "cultures" ? "#2c5f2d" : "transparent", color: activeTab === "cultures" ? "white" : "var(--gray-600)", border: "none", borderRadius: "20px", cursor: "pointer", fontWeight: "500" }}
                >
                    <FiPackage style={{ marginRight: "6px", verticalAlign: "middle" }} />
                    Cultures
                </button>
                <button
                    onClick={() => setActiveTab("trends")}
                    style={{ padding: "8px 16px", background: activeTab === "trends" ? "#2c5f2d" : "transparent", color: activeTab === "trends" ? "white" : "var(--gray-600)", border: "none", borderRadius: "20px", cursor: "pointer", fontWeight: "500" }}
                >
                    <FiTrendingUp style={{ marginRight: "6px", verticalAlign: "middle" }} />
                    Tendances
                </button>
                <button
                    onClick={() => setActiveTab("compare")}
                    style={{ padding: "8px 16px", background: activeTab === "compare" ? "#2c5f2d" : "transparent", color: activeTab === "compare" ? "white" : "var(--gray-600)", border: "none", borderRadius: "20px", cursor: "pointer", fontWeight: "500" }}
                >
                    <FiCornerDownRight style={{ marginRight: "6px", verticalAlign: "middle" }} />
                    Comparer
                </button>
                <button
                    onClick={() => setActiveTab("insights")}
                    style={{ padding: "8px 16px", background: activeTab === "insights" ? "#2c5f2d" : "transparent", color: activeTab === "insights" ? "white" : "var(--gray-600)", border: "none", borderRadius: "20px", cursor: "pointer", fontWeight: "500" }}
                >
                    <FiZap style={{ marginRight: "6px", verticalAlign: "middle" }} />
                    Insights
                </button>
            </div>

            {/* Cartes KPI (visibles sur tous les onglets) */}
            {dashboard?.cards && (
                <div className="stats-grid" style={{ marginBottom: "24px" }}>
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
                            <div className="stat-value">{dashboard.cards.total_surface_ha?.toLocaleString() || 0}</div>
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
                <div className="card" style={{ marginBottom: "24px", background: "#fff3cd", borderLeft: "4px solid #ffc107" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }}>
                        <FiAlertCircle style={{ color: "#856404" }} />
                        <strong style={{ color: "#856404" }}>Alertes</strong>
                    </div>
                    <ul style={{ margin: 0, paddingLeft: "20px", color: "#856404" }}>
                        {dashboard.alerts.map((alert, idx) => (
                            <li key={idx} style={{ marginBottom: "4px" }}>{alert}</li>
                        ))}
                    </ul>
                </div>
            )}

            {/* Contenu des onglets */}
            {activeTab === "dashboard" && (
                <div className="charts-grid">
                    {/* Distribution des risques */}
                    <div className="chart-card">
                        <div className="chart-title">
                            <FiPieChart style={{ marginRight: "8px" }} />
                            Distribution des risques
                        </div>
                        <div style={{ maxWidth: "280px", margin: "0 auto" }}>
                            <Pie data={riskChartData} options={riskChartOptions} />
                        </div>
                    </div>

                    {/* Top cultures */}
                    <div className="chart-card">
                        <div className="chart-title">
                            <FiBarChart2 style={{ marginRight: "8px" }} />
                            Top cultures par rendement
                        </div>
                        <Bar data={topCulturesData} options={topCulturesOptions} />
                    </div>

                    {/* Top régions */}
                    <div className="chart-card">
                        <div className="chart-title">
                            <FiBarChart2 style={{ marginRight: "8px" }} />
                            Top régions par rendement
                        </div>
                        <Bar data={topRegionsData} options={topCulturesOptions} />
                    </div>

                    {/* Tendances saisonnières */}
                    <div className="chart-card">
                        <div className="chart-title">
                            <FiTrendingUp style={{ marginRight: "8px" }} />
                            Tendances saisonnières
                        </div>
                        <Line data={trendsData} options={trendsOptions} />
                        {trends?.best_season && (
                            <div style={{ marginTop: "12px", textAlign: "center", fontSize: "12px", color: "var(--gray-500)" }}>
                                🌟 Meilleure saison: <strong>{trends.best_season}</strong>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {activeTab === "regions" && (
                <div>
                    {/* Sélecteur de région */}
                    <div className="card" style={{ marginBottom: "24px" }}>
                        <div className="card-title">
                            <FiMapPin style={{ marginRight: "8px" }} />
                            Sélectionner une région
                        </div>
                        <div style={{ display: "flex", gap: "16px", flexWrap: "wrap" }}>
                            <select
                                className="form-select"
                                value={selectedRegion}
                                onChange={(e) => setSelectedRegion(e.target.value)}
                                style={{ flex: 1, minWidth: "200px" }}
                            >
                                <option value="">Choisir une région</option>
                                {statistics?.top_regions_by_yield && Object.keys(statistics.top_regions_by_yield).map(region => (
                                    <option key={region} value={region}>{region}</option>
                                ))}
                            </select>
                            <button
                                className="btn btn-primary"
                                onClick={() => loadRegionDetails(selectedRegion)}
                                disabled={!selectedRegion}
                            >
                                <FiEye style={{ marginRight: "6px" }} />
                                Analyser
                            </button>
                        </div>
                    </div>

                    {/* Détails de la région */}
                    {regionDetails && (
                        <div className="card">
                            <div className="card-title">
                                <FiMapPin style={{ marginRight: "8px" }} />
                                Analyse de la région: {regionDetails.region}
                            </div>

                            {/* Résumé */}
                            <div className="stats-grid" style={{ marginBottom: "20px" }}>
                                <div className="stat-card" style={{ padding: "12px" }}>
                                    <div className="stat-value">{regionDetails.summary?.average_yield || 0}</div>
                                    <div className="stat-label">Rendement moyen (t/ha)</div>
                                </div>
                                <div className="stat-card" style={{ padding: "12px" }}>
                                    <div className="stat-value">{regionDetails.summary?.total_surface_ha?.toLocaleString() || 0}</div>
                                    <div className="stat-label">Surface totale (ha)</div>
                                </div>
                                <div className="stat-card" style={{ padding: "12px" }}>
                                    <div className="stat-value">{regionDetails.summary?.total_production?.toLocaleString() || 0}</div>
                                    <div className="stat-label">Production totale (tonnes)</div>
                                </div>
                                <div className="stat-card" style={{ padding: "12px" }}>
                                    <div className="stat-value">{regionDetails.summary?.dominant_risk || "N/A"}</div>
                                    <div className="stat-label">Risque dominant</div>
                                </div>
                            </div>

                            {/* Conditions climatiques */}
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "16px", marginBottom: "20px", padding: "16px", background: "var(--gray-50)", borderRadius: "12px" }}>
                                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                                    <FiThermometer style={{ fontSize: "24px", color: "#e63946" }} />
                                    <div>
                                        <div style={{ fontSize: "12px", color: "var(--gray-500)" }}>Température moyenne</div>
                                        <div style={{ fontSize: "20px", fontWeight: "600" }}>{regionDetails.summary?.average_temp || "—"}°C</div>
                                    </div>
                                </div>
                                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                                    <FiDroplet style={{ fontSize: "24px", color: "#185a9d" }} />
                                    <div>
                                        <div style={{ fontSize: "12px", color: "var(--gray-500)" }}>Pluviométrie moyenne</div>
                                        <div style={{ fontSize: "20px", fontWeight: "600" }}>{regionDetails.summary?.average_rain || "—"} mm</div>
                                    </div>
                                </div>
                                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                                    <FiPackage style={{ fontSize: "24px", color: "#2d6a4f" }} />
                                    <div>
                                        <div style={{ fontSize: "12px", color: "var(--gray-500)" }}>Sol dominant</div>
                                        <div style={{ fontSize: "20px", fontWeight: "600" }}>{regionDetails.summary?.dominant_soil || "—"}</div>
                                    </div>
                                </div>
                            </div>

                            {/* Top cultures */}
                            {regionDetails.top_cultures && Object.keys(regionDetails.top_cultures).length > 0 && (
                                <div style={{ marginBottom: "20px" }}>
                                    <h4 style={{ marginBottom: "12px", fontSize: "16px", fontWeight: "600" }}>🌾 Top cultures</h4>
                                    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                                        {Object.entries(regionDetails.top_cultures).slice(0, 5).map(([culture, yieldVal], idx) => (
                                            <div key={culture} style={{ display: "flex", alignItems: "center", gap: "12px", padding: "8px", background: "var(--gray-50)", borderRadius: "8px" }}>
                                                <div style={{ width: "28px", fontWeight: "600", color: "var(--gray-500)" }}>#{idx + 1}</div>
                                                <div style={{ flex: 1 }}>{culture}</div>
                                                <div style={{ fontWeight: "600", color: "#2d6a4f" }}>{yieldVal} t/ha</div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Recommandations */}
                            {regionDetails.recommendations && (
                                <div style={{ padding: "16px", background: "#e8f4e8", borderRadius: "12px" }}>
                                    <strong>💡 Recommandations</strong>
                                    <ul style={{ marginTop: "8px", marginBottom: 0, paddingLeft: "20px" }}>
                                        {regionDetails.recommendations.map((rec, idx) => (
                                            <li key={idx}>{rec}</li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}

            {activeTab === "cultures" && (
                <div>
                    {/* Sélecteur de culture */}
                    <div className="card" style={{ marginBottom: "24px" }}>
                        <div className="card-title">
                            <FiPackage style={{ marginRight: "8px" }} />
                            Sélectionner une culture
                        </div>
                        <div style={{ display: "flex", gap: "16px", flexWrap: "wrap" }}>
                            <select
                                className="form-select"
                                value={selectedCulture}
                                onChange={(e) => setSelectedCulture(e.target.value)}
                                style={{ flex: 1, minWidth: "200px" }}
                            >
                                <option value="">Choisir une culture</option>
                                {statistics?.top_cultures_by_yield && Object.keys(statistics.top_cultures_by_yield).map(culture => (
                                    <option key={culture} value={culture}>{culture}</option>
                                ))}
                            </select>
                            <button
                                className="btn btn-primary"
                                onClick={() => loadCultureDetails(selectedCulture)}
                                disabled={!selectedCulture}
                            >
                                <FiEye style={{ marginRight: "6px" }} />
                                Analyser
                            </button>
                        </div>
                    </div>

                    {/* Détails de la culture */}
                    {cultureDetails && (
                        <div className="card">
                            <div className="card-title">
                                <FiPackage style={{ marginRight: "8px" }} />
                                Analyse de la culture: {cultureDetails.culture}
                            </div>

                            {/* Résumé */}
                            <div className="stats-grid" style={{ marginBottom: "20px" }}>
                                <div className="stat-card" style={{ padding: "12px" }}>
                                    <div className="stat-value">{cultureDetails.summary?.average_yield || 0}</div>
                                    <div className="stat-label">Rendement moyen (t/ha)</div>
                                </div>
                                <div className="stat-card" style={{ padding: "12px" }}>
                                    <div className="stat-value">{cultureDetails.summary?.total_surface_ha?.toLocaleString() || 0}</div>
                                    <div className="stat-label">Surface totale (ha)</div>
                                </div>
                                <div className="stat-card" style={{ padding: "12px" }}>
                                    <div className="stat-value">{cultureDetails.summary?.success_rate || 0}%</div>
                                    <div className="stat-label">Taux de succès</div>
                                </div>
                                <div className="stat-card" style={{ padding: "12px" }}>
                                    <div className="stat-value">{cultureDetails.summary?.best_region || "N/A"}</div>
                                    <div className="stat-label">Meilleure région</div>
                                </div>
                            </div>

                            {/* Performance régionale */}
                            {cultureDetails.regional_performance && Object.keys(cultureDetails.regional_performance).length > 0 && (
                                <div style={{ marginBottom: "20px" }}>
                                    <h4 style={{ marginBottom: "12px", fontSize: "16px", fontWeight: "600" }}>📍 Performance par région</h4>
                                    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                                        {Object.entries(cultureDetails.regional_performance).slice(0, 5).map(([region, yieldVal], idx) => (
                                            <div key={region} style={{ display: "flex", alignItems: "center", gap: "12px", padding: "8px", background: "var(--gray-50)", borderRadius: "8px" }}>
                                                <div style={{ width: "28px", fontWeight: "600", color: "var(--gray-500)" }}>#{idx + 1}</div>
                                                <div style={{ flex: 1 }}>{region}</div>
                                                <div style={{ fontWeight: "600", color: "#2d6a4f" }}>{yieldVal} t/ha</div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Distribution des risques */}
                            {cultureDetails.risk_distribution && (
                                <div style={{ marginBottom: "20px" }}>
                                    <h4 style={{ marginBottom: "12px", fontSize: "16px", fontWeight: "600" }}>⚠️ Distribution des risques</h4>
                                    <div style={{ display: "flex", gap: "16px", flexWrap: "wrap" }}>
                                        {Object.entries(cultureDetails.risk_distribution).map(([risk, count]) => (
                                            <div key={risk} style={{
                                                padding: "8px 16px",
                                                background: risk === "Faible" ? "#d4edda" : risk === "Moyen" ? "#fff3cd" : "#f8d7da",
                                                borderRadius: "20px",
                                                color: risk === "Faible" ? "#155724" : risk === "Moyen" ? "#856404" : "#721c24"
                                            }}>
                                                {risk}: {count} cas
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Recommandations */}
                            {cultureDetails.recommendations && (
                                <div style={{ padding: "16px", background: "#e8f4e8", borderRadius: "12px" }}>
                                    <strong>💡 Recommandations</strong>
                                    <ul style={{ marginTop: "8px", marginBottom: 0, paddingLeft: "20px" }}>
                                        {cultureDetails.recommendations.map((rec, idx) => (
                                            <li key={idx}>{rec}</li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}

            {activeTab === "trends" && (
                <div className="card">
                    <div className="card-title">
                        <FiTrendingUp style={{ marginRight: "8px" }} />
                        Analyse des tendances
                    </div>
                    <div style={{ maxWidth: "600px", margin: "0 auto" }}>
                        <Line data={trendsData} options={trendsOptions} />
                    </div>

                    {trends?.best_season && (
                        <div style={{ marginTop: "20px", padding: "16px", background: "#e8f4e8", borderRadius: "12px", textAlign: "center" }}>
                            <FiZap style={{ fontSize: "24px", color: "#2d6a4f", marginBottom: "8px" }} />
                            <div><strong>Meilleure saison:</strong> {trends.best_season}</div>
                            <div style={{ fontSize: "13px", color: "var(--gray-600)", marginTop: "8px" }}>
                                {trends.best_season === "Pluvieuse"
                                    ? "🌧️ La saison des pluies offre les meilleurs rendements grâce à une irrigation naturelle optimale."
                                    : trends.best_season === "Sèche"
                                        ? "☀️ La saison sèche nécessite une irrigation adaptée mais permet de bonnes récoltes."
                                        : "❄️ La saison fraîche est idéale pour certaines cultures comme la pomme de terre."}
                            </div>
                        </div>
                    )}

                    {trends?.statistics && (
                        <div style={{ marginTop: "20px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "12px" }}>
                            <div style={{ textAlign: "center", padding: "12px", background: "var(--gray-50)", borderRadius: "10px" }}>
                                <div style={{ fontSize: "12px", color: "var(--gray-500)" }}>Moyenne</div>
                                <div style={{ fontSize: "20px", fontWeight: "600" }}>{trends.statistics.mean} t/ha</div>
                            </div>
                            <div style={{ textAlign: "center", padding: "12px", background: "var(--gray-50)", borderRadius: "10px" }}>
                                <div style={{ fontSize: "12px", color: "var(--gray-500)" }}>Écart-type</div>
                                <div style={{ fontSize: "20px", fontWeight: "600" }}>{trends.statistics.std} t/ha</div>
                            </div>
                            <div style={{ textAlign: "center", padding: "12px", background: "var(--gray-50)", borderRadius: "10px" }}>
                                <div style={{ fontSize: "12px", color: "var(--gray-500)" }}>Tendance</div>
                                <div style={{ fontSize: "20px", fontWeight: "600", color: trends.statistics.trend === "croissant" ? "#2ecc71" : trends.statistics.trend === "décroissant" ? "#e63946" : "#ffb703" }}>
                                    {trends.statistics.trend === "croissant" ? "📈 +" : trends.statistics.trend === "décroissant" ? "📉 -" : "➡️ "}
                                    {trends.statistics.trend}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {activeTab === "compare" && (
                <div className="card">
                    <div className="card-title">
                        <FiCornerDownRight style={{ marginRight: "8px" }} />
                        Comparaison
                    </div>

                    <div style={{ display: "flex", gap: "16px", flexWrap: "wrap", marginBottom: "20px" }}>
                        <select
                            className="form-select"
                            value={comparisonType}
                            onChange={(e) => setComparisonType(e.target.value)}
                            style={{ width: "150px" }}
                        >
                            <option value="region">Régions</option>
                            <option value="culture">Cultures</option>
                            <option value="season">Saisons</option>
                        </select>
                        <input
                            type="text"
                            className="form-input"
                            placeholder={`Ex: ${comparisonType === "region" ? "Androy,Sava,Alaotra" : comparisonType === "culture" ? "Riz,Mais,Manioc" : "Pluvieuse,Sèche,Froide"}`}
                            value={comparisonItems}
                            onChange={(e) => setComparisonItems(e.target.value)}
                            style={{ flex: 1, minWidth: "200px" }}
                        />
                        <button className="btn btn-primary" onClick={loadComparison}>
                            <FiCornerDownRight style={{ marginRight: "6px" }} />
                            Comparer
                        </button>
                    </div>

                    {comparisonResult && (
                        <div>
                            {comparisonResult.comparisons?.map((item, idx) => (
                                <div key={idx} style={{ marginBottom: "16px", padding: "16px", background: "var(--gray-50)", borderRadius: "12px" }}>
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "12px" }}>
                                        <h3 style={{ margin: 0, fontSize: "18px", fontWeight: "600" }}>{item.name}</h3>
                                        <div style={{ padding: "4px 12px", background: item.avg_yield > (comparisonResult.best_overall?.avg_yield || 0) - 0.5 ? "#d4edda" : "#f8d7da", borderRadius: "20px", fontSize: "12px" }}>
                                            {item.avg_yield > (comparisonResult.best_overall?.avg_yield || 0) - 0.5 ? "🏆 Excellent" : "📊 Moyen"}
                                        </div>
                                    </div>
                                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: "12px" }}>
                                        <div><span style={{ color: "var(--gray-500)" }}>Rendement:</span> <strong>{item.avg_yield} t/ha</strong></div>
                                        <div><span style={{ color: "var(--gray-500)" }}>Surface:</span> <strong>{item.total_surface?.toLocaleString()} ha</strong></div>
                                        <div><span style={{ color: "var(--gray-500)" }}>Production:</span> <strong>{item.total_production?.toLocaleString()} t</strong></div>
                                        <div><span style={{ color: "var(--gray-500)" }}>Risque élevé:</span> <strong style={{ color: "#e63946" }}>{item.risk_high_percent}%</strong></div>
                                    </div>
                                    {item.best_culture && <div style={{ marginTop: "8px", fontSize: "13px", color: "var(--gray-600)" }}>🌾 Meilleure culture: {item.best_culture}</div>}
                                    {item.best_region && <div style={{ marginTop: "8px", fontSize: "13px", color: "var(--gray-600)" }}>📍 Meilleure région: {item.best_region}</div>}
                                    {item.best_season && <div style={{ marginTop: "8px", fontSize: "13px", color: "var(--gray-600)" }}>📅 Meilleure saison: {item.best_season}</div>}
                                    {item.avg_temp && <div style={{ marginTop: "8px", fontSize: "13px", color: "var(--gray-600)" }}>🌡️ Température: {item.avg_temp}°C | 💧 Pluie: {item.avg_rain} mm</div>}
                                </div>
                            ))}

                            {comparisonResult.best_overall && (
                                <div style={{ marginTop: "20px", padding: "16px", background: "linear-gradient(135deg, #2d6a4f, #1b4332)", borderRadius: "12px", color: "white", textAlign: "center" }}>
                                    <FiTrophy style={{ fontSize: "32px", marginBottom: "8px" }} />
                                    <div><strong>🏆 Meilleur {comparisonResult.type}</strong></div>
                                    <div style={{ fontSize: "24px", fontWeight: "700", marginTop: "4px" }}>{comparisonResult.best_overall.name}</div>
                                    <div style={{ fontSize: "14px", marginTop: "4px" }}>Rendement: {comparisonResult.best_overall.avg_yield} t/ha</div>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}

            {activeTab === "insights" && insights && (
                <div className="card">
                    <div className="card-title">
                        <FiZap style={{ marginRight: "8px" }} />
                        Insights Intelligents
                    </div>

                    {/* Résumé */}
                    {insights.summary && (
                        <div className="stats-grid" style={{ marginBottom: "20px" }}>
                            <div className="stat-card" style={{ padding: "12px" }}>
                                <div className="stat-value">{insights.summary.total_analyzed || 0}</div>
                                <div className="stat-label">Analyses</div>
                            </div>
                            <div className="stat-card" style={{ padding: "12px" }}>
                                <div className="stat-value" style={{ color: "#e63946" }}>{insights.summary.high_risk_percent || 0}%</div>
                                <div className="stat-label">Risque élevé</div>
                            </div>
                            <div className="stat-card" style={{ padding: "12px" }}>
                                <div className="stat-value">{insights.summary.best_region || "N/A"}</div>
                                <div className="stat-label">Meilleure région</div>
                            </div>
                            <div className="stat-card" style={{ padding: "12px" }}>
                                <div className="stat-value">{insights.summary.best_culture || "N/A"}</div>
                                <div className="stat-label">Meilleure culture</div>
                            </div>
                        </div>
                    )}

                    {/* Insights */}
                    {insights.insights && insights.insights.length > 0 && (
                        <div style={{ marginBottom: "20px" }}>
                            <h4 style={{ marginBottom: "12px", fontSize: "16px", fontWeight: "600" }}>💡 Insights clés</h4>
                            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                                {insights.insights.map((insight, idx) => (
                                    <div key={idx} style={{ padding: "12px", background: "var(--gray-50)", borderRadius: "10px", display: "flex", alignItems: "center", gap: "12px" }}>
                                        <span style={{ fontSize: "20px" }}>💡</span>
                                        <span>{insight}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Recommandations */}
                    {insights.recommendations && insights.recommendations.length > 0 && (
                        <div style={{ marginBottom: "20px" }}>
                            <h4 style={{ marginBottom: "12px", fontSize: "16px", fontWeight: "600" }}>🎯 Recommandations</h4>
                            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                                {insights.recommendations.map((rec, idx) => (
                                    <div key={idx} style={{ padding: "12px", background: "#e8f4e8", borderRadius: "10px", display: "flex", alignItems: "center", gap: "12px" }}>
                                        <FiTruck style={{ color: "#2d6a4f" }} />
                                        <span>{rec}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Avertissements */}
                    {insights.warnings && insights.warnings.length > 0 && (
                        <div>
                            <h4 style={{ marginBottom: "12px", fontSize: "16px", fontWeight: "600" }}>⚠️ Avertissements</h4>
                            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                                {insights.warnings.map((warning, idx) => (
                                    <div key={idx} style={{ padding: "12px", background: "#fff3cd", borderRadius: "10px", display: "flex", alignItems: "center", gap: "12px" }}>
                                        <FiAlertCircle style={{ color: "#856404" }} />
                                        <span style={{ color: "#856404" }}>{warning}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}

            <style>{`
                @keyframes spin {
                    0% { transform: rotate(0deg); }
                    100% { transform: rotate(360deg); }
                }
                .stats-grid {
                    display: grid;
                    grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
                    gap: 16px;
                }
                .stat-card {
                    background: white;
                    border-radius: 16px;
                    padding: 20px;
                    display: flex;
                    align-items: center;
                    gap: 16px;
                    box-shadow: 0 2px 8px rgba(0,0,0,0.05);
                    border: 1px solid var(--gray-200);
                    transition: transform 0.2s, box-shadow 0.2s;
                }
                .stat-card:hover {
                    transform: translateY(-2px);
                    box-shadow: 0 4px 12px rgba(0,0,0,0.1);
                }
                .stat-icon {
                    font-size: 32px;
                }
                .stat-value {
                    font-size: 28px;
                    font-weight: 700;
                    color: var(--gray-800);
                    line-height: 1.2;
                }
                .stat-label {
                    font-size: 12px;
                    color: var(--gray-500);
                    margin-top: 4px;
                }
                .charts-grid {
                    display: grid;
                    grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
                    gap: 24px;
                }
                .chart-card {
                    background: white;
                    border-radius: 16px;
                    padding: 20px;
                    box-shadow: 0 2px 8px rgba(0,0,0,0.05);
                    border: 1px solid var(--gray-200);
                }
                .chart-title {
                    font-size: 16px;
                    font-weight: 600;
                    margin-bottom: 16px;
                    display: flex;
                    align-items: center;
                    color: var(--gray-700);
                }
                .card {
                    background: white;
                    border-radius: 16px;
                    padding: 24px;
                    box-shadow: 0 2px 8px rgba(0,0,0,0.05);
                    border: 1px solid var(--gray-200);
                }
                .card-title {
                    font-size: 18px;
                    font-weight: 600;
                    margin-bottom: 20px;
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    color: var(--gray-800);
                }
                .form-select, .form-input {
                    padding: 10px 14px;
                    border: 1px solid var(--gray-300);
                    border-radius: 10px;
                    font-size: 14px;
                    transition: all 0.2s;
                }
                .form-select:focus, .form-input:focus {
                    outline: none;
                    border-color: #2c5f2d;
                    box-shadow: 0 0 0 3px rgba(44, 95, 45, 0.1);
                }
                .btn {
                    padding: 10px 20px;
                    border-radius: 10px;
                    font-weight: 500;
                    cursor: pointer;
                    transition: all 0.2s;
                    border: none;
                }
                .btn-primary {
                    background: #2c5f2d;
                    color: white;
                }
                .btn-primary:hover {
                    background: #1b4332;
                    transform: translateY(-1px);
                }
                .btn-outline {
                    background: transparent;
                    border: 1px solid var(--gray-300);
                    color: var(--gray-700);
                }
                .btn-outline:hover {
                    background: var(--gray-50);
                    border-color: var(--gray-400);
                }
            `}</style>
        </div>
    );
};

// Composant Trophée pour la meilleure performance 
const FiTrophy = ({ style }) => (
    <svg style={style} width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
        <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
        <path d="M4 22h16" />
        <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
        <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
        <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
    </svg>
);

export default Analytics;