// src/App.js
import React, { useState, useEffect } from "react";
import "./App.css";
import agricultureApi from "./services/api";
import Navbar from "./components/Navbar";
import Dashboard from "./components/Dashboard";
import Prediction from "./components/Prediction";
import Recommendation from "./components/Recommendation";
import Analytics from "./components/Analytics";
import LoadingSpinner from "./components/LoadingSpinner";

function App() {
    const [activeTab, setActiveTab] = useState("dashboard");
    const [apiStatus, setApiStatus] = useState("checking");
    const [regions, setRegions] = useState([]);
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        checkApiHealth();
        loadInitialData();
    }, []);

    const checkApiHealth = async () => {
        try {
            const response = await fetch("http://localhost:5000/health");
            if (response.ok) {
                setApiStatus("connected");
                console.log("✅ API Gateway connectée");
            } else {
                setApiStatus("error");
            }
        } catch (error) {
            setApiStatus("error");
            console.error("❌ API Gateway inaccessible");
        }
    };

    const loadInitialData = async () => {
        setLoading(true);
        try {
            const [regionsData, statsData] = await Promise.all([
                agricultureApi.getRegions(),
                agricultureApi.getStatistics()
            ]);
            setRegions(regionsData.regions || []);
            setStats(statsData.summary || {});
        } catch (error) {
            console.error("Erreur chargement:", error);
            // Données de secours
            setRegions(["Alaotra Mangoro", "Analamanga", "Vakinankaratra", "Boeny", "Menabe", "Androy"]);
            setStats({ total_regions: 6, average_yield: 3.8 });
        } finally {
            setLoading(false);
        }
    };

    const renderContent = () => {
        if (loading) return <LoadingSpinner />;

        switch (activeTab) {
            case "dashboard":
                return <Dashboard stats={stats} regions={regions} />;
            case "predict":
                return <Prediction regions={regions} />;
            case "recommend":
                return <Recommendation regions={regions} />;
            case "analytics":
                return <Analytics />;
            default:
                return <Dashboard stats={stats} regions={regions} />;
        }
    };

    return (
        <div className="app">
            <Navbar activeTab={activeTab} setActiveTab={setActiveTab} apiStatus={apiStatus} />



            <main className="main-content">
                {renderContent()}
            </main>

            <footer className="footer">
                <div className="footer-content">
                    <div className="footer-left">
                        <span className="footer-logo">🌾 AgriVision Madagascar</span>
                        <span className="footer-version">v3.0</span>
                    </div>
                    <div className="footer-center">
                        <span>🚀 Microservices | Temporal | Kafka | ML</span>
                    </div>
                    <div className="footer-right">
                        <span>© 2024 - Plateforme Agricole Intelligente</span>
                    </div>
                </div>
            </footer>
        </div>
    );
}

export default App;