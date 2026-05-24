// src/components/Prediction.js - VERSION MODERNE & PROFESSIONNELLE

import React, { useState, useEffect } from "react";
import {
    FiMapPin,
    FiPackage,
    FiCalendar,
    FiLoader,
    FiRefreshCw,
    FiTrendingUp,
    FiAlertCircle,
    FiCloudRain,
    FiThermometer,
    FiDroplet,
    FiWind,
    FiSun,
    FiBarChart2
} from "react-icons/fi";

import { agricultureApi } from "../services/api";

const Prediction = () => {

    const [formData, setFormData] = useState({
        region: "",
        culture: "",
        season: "Pluvieuse",
        surface_ha: 5,

        // Nouveaux paramètres IA
        temperature: 28,
        humidite: 75,
        precipitation: 120,
        ph_sol: 6.5,
        fertilite_sol: "Moyenne",
        ensoleillement: 7,
        vitesse_vent: 15
    });

    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [availableRegions, setAvailableRegions] = useState([]);
    const [availableCultures, setAvailableCultures] = useState([]);
    const [loadingData, setLoadingData] = useState(true);

    const [seasons] = useState([
        { value: "Pluvieuse", label: "🌧️ Saison Pluvieuse" },
        { value: "Sèche", label: "☀️ Saison Sèche" },
        { value: "Froide", label: "❄️ Saison Froide" }
    ]);

    const [soilLevels] = useState([
        "Faible",
        "Moyenne",
        "Élevée"
    ]);

    useEffect(() => {
        loadInitialData();
    }, []);

    const loadInitialData = async () => {
        setLoadingData(true);

        try {

            let regions = [];
            let cultures = [];

            try {
                const info = await agricultureApi.getInfo();

                regions = info.regions || [];
                cultures = info.cultures || [];

            } catch (err) {

                regions = [
                    "Analamanga",
                    "Alaotra Mangoro",
                    "Boeny",
                    "Menabe",
                    "SAVA",
                    "Vakinankaratra"
                ];

                cultures = [
                    "Riz",
                    "Maïs",
                    "Manioc",
                    "Vanille",
                    "Haricot",
                    "Pomme de terre",
                    "Café",
                    "Girofle"
                ];
            }

            setAvailableRegions(regions);
            setAvailableCultures(cultures);

            setFormData(prev => ({
                ...prev,
                region: regions[0],
                culture: cultures[0]
            }));

        } catch (error) {
            setError("Impossible de charger les données.");
        } finally {
            setLoadingData(false);
        }
    };

    const handlePredict = async () => {

        setLoading(true);
        setError("");
        setResult(null);

        try {

            const data = await agricultureApi.predict(formData);

            setResult(data);

        } catch (err) {

            setError(
                err.message ||
                "Erreur lors de la prédiction."
            );

        } finally {
            setLoading(false);
        }
    };

    const handleReset = () => {

        setResult(null);
        setError("");

        setFormData({
            region: availableRegions[0] || "",
            culture: availableCultures[0] || "",
            season: "Pluvieuse",
            surface_ha: 5,
            temperature: 28,
            humidite: 75,
            precipitation: 120,
            ph_sol: 6.5,
            fertilite_sol: "Moyenne",
            ensoleillement: 7,
            vitesse_vent: 15
        });
    };

    const getRiskColor = (risk) => {
        switch (risk) {
            case "Faible":
                return "#16a34a";
            case "Moyen":
                return "#f59e0b";
            case "Élevé":
                return "#dc2626";
            default:
                return "#475569";
        }
    };

    if (loadingData) {
        return (
            <div style={styles.loadingContainer}>
                <FiLoader className="spin" size={40} color="#16a34a" />
                <p style={{ marginTop: 12 }}>
                    Chargement des données...
                </p>
            </div>
        );
    }

    return (
        <div style={styles.container}>

            <style>
                {`
                    .spin {
                        animation: spin 1s linear infinite;
                    }

                    @keyframes spin {
                        from { transform: rotate(0deg); }
                        to { transform: rotate(360deg); }
                    }

                    input:focus,
                    select:focus {
                        outline: none;
                        border-color: #16a34a;
                        box-shadow: 0 0 0 3px rgba(22,163,74,0.15);
                    }
                `}
            </style>

            {/* HEADER */}

            <div style={styles.header}>
                <div>
                    <h1 style={styles.title}>
                        🌾 Prédiction Agricole Intelligente
                    </h1>

                    <p style={styles.subtitle}>
                        Analyse intelligente des cultures avec IA
                    </p>
                </div>

                <div style={styles.badge}>
                    <FiBarChart2 />
                    IA Agricole
                </div>
            </div>

            {/* FORMULAIRE */}

            <div style={styles.card}>

                <div style={styles.sectionTitle}>
                    📊 Paramètres de Prédiction
                </div>

                <div style={styles.grid}>

                    {/* REGION */}

                    <FormField
                        icon={<FiMapPin />}
                        label="Région"
                    >
                        <select
                            style={styles.input}
                            value={formData.region}
                            onChange={(e) =>
                                setFormData({
                                    ...formData,
                                    region: e.target.value
                                })
                            }
                        >
                            {availableRegions.map(region => (
                                <option key={region} value={region}>
                                    {region}
                                </option>
                            ))}
                        </select>
                    </FormField>

                    {/* CULTURE */}

                    <FormField
                        icon={<FiPackage />}
                        label="Culture"
                    >
                        <select
                            style={styles.input}
                            value={formData.culture}
                            onChange={(e) =>
                                setFormData({
                                    ...formData,
                                    culture: e.target.value
                                })
                            }
                        >
                            {availableCultures.map(culture => (
                                <option key={culture} value={culture}>
                                    {culture}
                                </option>
                            ))}
                        </select>
                    </FormField>

                    {/* SAISON */}

                    <FormField
                        icon={<FiCalendar />}
                        label="Saison"
                    >
                        <select
                            style={styles.input}
                            value={formData.season}
                            onChange={(e) =>
                                setFormData({
                                    ...formData,
                                    season: e.target.value
                                })
                            }
                        >
                            {seasons.map(s => (
                                <option key={s.value} value={s.value}>
                                    {s.label}
                                </option>
                            ))}
                        </select>
                    </FormField>

                    {/* SURFACE */}

                    <FormField
                        label="Surface (ha)"
                    >
                        <input
                            type="number"
                            style={styles.input}
                            value={formData.surface_ha}
                            onChange={(e) =>
                                setFormData({
                                    ...formData,
                                    surface_ha: parseFloat(e.target.value)
                                })
                            }
                        />
                    </FormField>

                    {/* TEMPERATURE */}

                    <FormField
                        icon={<FiThermometer />}
                        label="Température (°C)"
                    >
                        <input
                            type="number"
                            style={styles.input}
                            value={formData.temperature}
                            onChange={(e) =>
                                setFormData({
                                    ...formData,
                                    temperature: parseFloat(e.target.value)
                                })
                            }
                        />
                    </FormField>

                    {/* HUMIDITE */}

                    <FormField
                        icon={<FiDroplet />}
                        label="Humidité (%)"
                    >
                        <input
                            type="number"
                            style={styles.input}
                            value={formData.humidite}
                            onChange={(e) =>
                                setFormData({
                                    ...formData,
                                    humidite: parseFloat(e.target.value)
                                })
                            }
                        />
                    </FormField>


                    {/* FERTILITE */}

                    <FormField
                        label="Fertilité du sol"
                    >
                        <select
                            style={styles.input}
                            value={formData.fertilite_sol}
                            onChange={(e) =>
                                setFormData({
                                    ...formData,
                                    fertilite_sol: e.target.value
                                })
                            }
                        >
                            {soilLevels.map(level => (
                                <option key={level} value={level}>
                                    {level}
                                </option>
                            ))}
                        </select>
                    </FormField>



                </div>

                {/* BOUTONS */}

                <div style={styles.buttonGroup}>

                    <button
                        style={styles.primaryButton}
                        onClick={handlePredict}
                        disabled={loading}
                    >
                        {
                            loading
                                ? (
                                    <>
                                        <FiLoader className="spin" />
                                        Analyse IA...
                                    </>
                                )
                                : (
                                    <>
                                        🔮 Lancer la Prédiction
                                    </>
                                )
                        }
                    </button>

                    <button
                        style={styles.secondaryButton}
                        onClick={handleReset}
                    >
                        <FiRefreshCw />
                        Réinitialiser
                    </button>

                </div>

                {/* ERREUR */}

                {error && (
                    <div style={styles.errorBox}>
                        <FiAlertCircle />
                        {error}
                    </div>
                )}

                {/* RESULTATS */}

                {result && (
                    <div style={styles.resultCard}>

                        <div style={styles.resultHeader}>
                            <FiTrendingUp />
                            Résultat de la prédiction
                        </div>

                        <div style={styles.resultGrid}>

                            <ResultItem
                                label="Rendement Total"
                                value={`${result.rendement_total} tonnes`}
                            />

                            <ResultItem
                                label="Rendement / ha"
                                value={`${result.rendement_par_ha} t/ha`}
                            />

                            <ResultItem
                                label="Risque"
                                value={result.risque}
                                color={getRiskColor(result.risque)}
                            />

                            <ResultItem
                                label="Culture adaptée"
                                value={
                                    result.culture_adaptee
                                        ? "✅ Oui"
                                        : "❌ Non"
                                }
                            />

                        </div>

                        {result.explanation && (
                            <div style={styles.explanation}>
                                {result.explanation}
                            </div>
                        )}

                    </div>
                )}

            </div>
        </div>
    );
};

/* ------------------------- */
/* COMPONENTS */
/* ------------------------- */

const FormField = ({ label, icon, children }) => (
    <div>
        <label style={styles.label}>
            {icon}
            {label}
        </label>

        {children}
    </div>
);

const ResultItem = ({ label, value, color }) => (
    <div style={styles.resultItem}>
        <div style={styles.resultLabel}>
            {label}
        </div>

        <div
            style={{
                ...styles.resultValue,
                color: color || "#0f172a"
            }}
        >
            {value}
        </div>
    </div>
);

/* ------------------------- */
/* STYLES */
/* ------------------------- */

const styles = {

    container: {
        padding: "24px",
        background: "#f8fafc",
        minHeight: "100vh"
    },

    loadingContainer: {
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        flexDirection: "column",
        height: "400px"
    },

    header: {
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: "28px",
        flexWrap: "wrap",
        gap: "16px"
    },

    title: {
        fontSize: "32px",
        fontWeight: "700",
        color: "#0f172a",
        marginBottom: "6px"
    },

    subtitle: {
        color: "#64748b",
        fontSize: "15px"
    },

    badge: {
        background: "#dcfce7",
        color: "#166534",
        padding: "10px 18px",
        borderRadius: "999px",
        display: "flex",
        alignItems: "center",
        gap: "8px",
        fontWeight: "600"
    },

    card: {
        background: "#ffffff",
        borderRadius: "20px",
        padding: "28px",
        boxShadow: "0 4px 20px rgba(0,0,0,0.05)"
    },

    sectionTitle: {
        fontSize: "20px",
        fontWeight: "700",
        marginBottom: "24px",
        color: "#0f172a"
    },

    grid: {
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(260px,1fr))",
        gap: "20px"
    },

    label: {
        display: "flex",
        alignItems: "center",
        gap: "8px",
        marginBottom: "8px",
        fontSize: "14px",
        fontWeight: "600",
        color: "#334155"
    },

    input: {
        width: "100%",
        padding: "14px",
        borderRadius: "12px",
        border: "1px solid #dbeafe",
        background: "#fff",
        fontSize: "14px",
        transition: "0.3s"
    },

    buttonGroup: {
        display: "flex",
        gap: "16px",
        marginTop: "32px",
        flexWrap: "wrap"
    },

    primaryButton: {
        background: "#16a34a",
        color: "#fff",
        border: "none",
        padding: "14px 22px",
        borderRadius: "12px",
        fontWeight: "600",
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
        gap: "8px",
        fontSize: "15px"
    },

    secondaryButton: {
        background: "#fff",
        color: "#334155",
        border: "1px solid #cbd5e1",
        padding: "14px 22px",
        borderRadius: "12px",
        fontWeight: "600",
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
        gap: "8px",
        fontSize: "15px"
    },

    errorBox: {
        marginTop: "20px",
        background: "#fef2f2",
        color: "#dc2626",
        padding: "14px",
        borderRadius: "12px",
        display: "flex",
        alignItems: "center",
        gap: "10px"
    },

    resultCard: {
        marginTop: "30px",
        background: "#f8fafc",
        borderRadius: "18px",
        padding: "24px"
    },

    resultHeader: {
        display: "flex",
        alignItems: "center",
        gap: "10px",
        fontSize: "20px",
        fontWeight: "700",
        marginBottom: "20px",
        color: "#0f172a"
    },

    resultGrid: {
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))",
        gap: "18px"
    },

    resultItem: {
        background: "#fff",
        borderRadius: "14px",
        padding: "18px"
    },

    resultLabel: {
        color: "#64748b",
        fontSize: "13px",
        marginBottom: "8px"
    },

    resultValue: {
        fontSize: "24px",
        fontWeight: "700"
    },

    explanation: {
        marginTop: "20px",
        background: "#ffffff",
        padding: "16px",
        borderRadius: "12px",
        lineHeight: "1.6",
        color: "#334155"
    }

};

export default Prediction;