// src/components/Navbar.js
// BARRE DE NAVIGATION LATÉRALE

import React, { useState } from "react";
import {
    FiHome, FiCpu, FiThumbsUp, FiBarChart2, FiMapPin,
    FiPackage, FiCalendar, FiTrendingUp, FiShield,
    FiZap, FiSettings, FiHelpCircle, FiChevronLeft,
    FiChevronRight, FiActivity, FiBell
} from "react-icons/fi";

const Navbar = ({ activeTab, setActiveTab, apiStatus }) => {
    const [collapsed, setCollapsed] = useState(false);

    // Menu principal
    const mainNavItems = [
        { id: "dashboard", label: "Tableau de bord", icon: <FiHome />, badge: null },
        { id: "predict", label: "Prédiction", icon: <FiCpu />, badge: "IA" },
        { id: "recommend", label: "Recommandations", icon: <FiThumbsUp />, badge: null },
        { id: "analytics", label: "Analytique", icon: <FiBarChart2 />, badge: "Stats" }
    ];

    const handleNavClick = (id) => {
        setActiveTab(id);
    };

    return (
        <nav className={`navbar-sidebar ${collapsed ? "collapsed" : ""}`}>
            {/* Logo et titre */}
            <div className="sidebar-header">
                <div className="logo-area" onClick={() => handleNavClick("dashboard")}>
                    <span className="logo-icon">🌾</span>
                    {!collapsed && (
                        <div className="logo-text">
                            <span className="logo-title">AgriPlatform</span>
                            <span className="logo-subtitle">Madagascar</span>
                        </div>
                    )}
                </div>
                <button
                    className="collapse-btn"
                    onClick={() => setCollapsed(!collapsed)}
                    title={collapsed ? "Développer" : "Réduire"}
                >
                    {collapsed ? <FiChevronRight /> : <FiChevronLeft />}
                </button>
            </div>

            {/* Section principale */}
            <div className="sidebar-section">
                {!collapsed && <div className="section-label">Menu principal</div>}
                <ul className="nav-list">
                    {mainNavItems.map(item => (
                        <li key={item.id}>
                            <button
                                className={`nav-link ${activeTab === item.id ? "active" : ""}`}
                                onClick={() => handleNavClick(item.id)}
                                title={collapsed ? item.label : ""}
                            >
                                <span className="nav-icon">{item.icon}</span>
                                {!collapsed && <span className="nav-label">{item.label}</span>}
                                {!collapsed && item.badge && (
                                    <span className="nav-badge">{item.badge}</span>
                                )}
                            </button>
                        </li>
                    ))}
                </ul>
            </div>




            {/* Section footer avec statut et actions */}
            <div className="sidebar-footer">
                {/* Statut API */}
                <div className={`status-indicator ${apiStatus === "connected" ? "connected" : "disconnected"}`}>
                    <div className="status-dot"></div>
                    {!collapsed && (
                        <span className="status-text">
                            {apiStatus === "connected" ? "API Connectée" : "Hors ligne"}
                        </span>
                    )}
                </div>

                {/* Boutons footer */}
                <div className="footer-actions">
                    <button className="footer-btn" title="Notifications">
                        <FiBell />
                        {!collapsed && <span>Notifications</span>}
                    </button>
                    <button className="footer-btn" title="Aide">
                        <FiHelpCircle />
                        {!collapsed && <span>Aide</span>}
                    </button>
                    <button className="footer-btn" title="Paramètres">
                        <FiSettings />
                        {!collapsed && <span>Paramètres</span>}
                    </button>
                </div>
            </div>

            <style>{`
                /* ============================================
                   BARRE DE NAVIGATION LATÉRALE
                ============================================ */
                
                .navbar-sidebar {
                    position: fixed;
                    left: 0;
                    top: 0;
                    bottom: 0;
                    width: 280px;
                    background: linear-gradient(180deg, #285a43 0%, #25583a 100%);
                    color: #ffffff;
                    display: flex;
                    flex-direction: column;
                    transition: width 0.3s cubic-bezier(0.4, 0, 0.2, 1);
                    z-index: 1000;
                    box-shadow: 2px 0 20px rgba(0, 0, 0, 0.15);
                    overflow-y: auto;
                    overflow-x: hidden;
                }
                
                .navbar-sidebar::-webkit-scrollbar {
                    width: 4px;
                }
                
                .navbar-sidebar::-webkit-scrollbar-track {
                    background: rgba(255, 255, 255, 0.1);
                }
                
                .navbar-sidebar::-webkit-scrollbar-thumb {
                    background: rgba(255, 255, 255, 0.3);
                    border-radius: 4px;
                }
                
                .navbar-sidebar.collapsed {
                    width: 80px;
                }
                
                /* En-tête */
                .sidebar-header {
                    padding: 24px 20px;
                    border-bottom: 1px solid rgba(255, 255, 255, 0.1);
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    margin-bottom: 20px;
                }
                
                .logo-area {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    cursor: pointer;
                    transition: opacity 0.2s;
                }
                
                .logo-area:hover {
                    opacity: 0.9;
                }
                
                .logo-icon {
                    font-size: 32px;
                }
                
                .logo-text {
                    display: flex;
                    flex-direction: column;
                }
                
                .logo-title {
                    font-size: 20px;
                    font-weight: 700;
                    letter-spacing: 0.5px;
                }
                
                .logo-subtitle {
                    font-size: 10px;
                    opacity: 0.7;
                    letter-spacing: 0.5px;
                }
                
                .collapse-btn {
                    background: rgba(255, 255, 255, 0.1);
                    border: none;
                    color: white;
                    width: 28px;
                    height: 28px;
                    border-radius: 8px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    cursor: pointer;
                    transition: all 0.2s;
                }
                
                .collapse-btn:hover {
                    background: rgba(255, 255, 255, 0.2);
                }
                
                /* Sections */
                .sidebar-section {
                    margin-bottom: 24px;
                }
                
                .section-label {
                    padding: 0 20px 8px 20px;
                    font-size: 11px;
                    font-weight: 600;
                    text-transform: uppercase;
                    letter-spacing: 1px;
                    color: rgba(255, 255, 255, 0.5);
                }
                
                .navbar-sidebar.collapsed .section-label {
                    display: none;
                }
                
                /* Liste de navigation */
                .nav-list {
                    list-style: none;
                    margin: 0;
                    padding: 0;
                }
                
                .nav-link {
                    display: flex;
                    align-items: center;
                    width: 100%;
                    padding: 12px 20px;
                    background: transparent;
                    border: none;
                    color: rgba(255, 255, 255, 0.8);
                    cursor: pointer;
                    transition: all 0.2s;
                    font-size: 14px;
                    font-weight: 500;
                    gap: 14px;
                    position: relative;
                }
                
                .nav-link:hover {
                    background: rgba(255, 255, 255, 0.08);
                    color: white;
                }
                
                .nav-link.active {
                    background: linear-gradient(90deg, rgba(46, 204, 113, 0.2) 0%, transparent 100%);
                    border-left: 3px solid #2ecc71;
                    color: white;
                }
                
                .nav-icon {
                    font-size: 20px;
                    min-width: 24px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }
                
                .nav-label {
                    flex: 1;
                    text-align: left;
                }
                
                .nav-badge {
                    font-size: 10px;
                    padding: 2px 8px;
                    border-radius: 20px;
                    background: rgba(46, 204, 113, 0.2);
                    color: #2ecc71;
                    font-weight: 600;
                }
                
                .nav-badge.stat {
                    background: rgba(255, 255, 255, 0.15);
                    color: white;
                }
                
                .nav-badge.alert {
                    background: rgba(230, 57, 70, 0.2);
                    color: #e63946;
                }
                
                .navbar-sidebar.collapsed .nav-badge {
                    display: none;
                }
                
                .navbar-sidebar.collapsed .nav-link {
                    justify-content: center;
                    padding: 12px;
                }
                
                .navbar-sidebar.collapsed .nav-icon {
                    font-size: 22px;
                    min-width: auto;
                }
                
                /* Footer */
                .sidebar-footer {
                    margin-top: auto;
                    padding: 20px;
                    border-top: 1px solid rgba(255, 255, 255, 0.1);
                }
                
                .status-indicator {
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    margin-bottom: 16px;
                    padding: 10px;
                    background: rgba(255, 255, 255, 0.05);
                    border-radius: 12px;
                }
                
                .status-dot {
                    width: 8px;
                    height: 8px;
                    border-radius: 50%;
                    background: #e63946;
                    animation: pulse 2s infinite;
                }
                
                .status-indicator.connected .status-dot {
                    background: #2ecc71;
                }
                
                .status-text {
                    font-size: 12px;
                    font-weight: 500;
                }
                
                .footer-actions {
                    display: flex;
                    flex-direction: column;
                    gap: 8px;
                }
                
                .footer-btn {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    padding: 10px;
                    background: transparent;
                    border: none;
                    color: rgba(255, 255, 255, 0.7);
                    cursor: pointer;
                    transition: all 0.2s;
                    border-radius: 10px;
                    font-size: 13px;
                }
                
                .footer-btn:hover {
                    background: rgba(255, 255, 255, 0.08);
                    color: white;
                }
                
                .footer-btn svg {
                    font-size: 18px;
                }
                
                .navbar-sidebar.collapsed .footer-btn {
                    justify-content: center;
                    padding: 10px;
                }
                
                .navbar-sidebar.collapsed .footer-btn span {
                    display: none;
                }
                
                .navbar-sidebar.collapsed .status-text {
                    display: none;
                }
                
                .navbar-sidebar.collapsed .status-indicator {
                    justify-content: center;
                    padding: 10px;
                }
                
                /* Animation pulsing pour le statut */
                @keyframes pulse {
                    0% {
                        opacity: 1;
                        transform: scale(1);
                    }
                    50% {
                        opacity: 0.6;
                        transform: scale(1.2);
                    }
                    100% {
                        opacity: 1;
                        transform: scale(1);
                    }
                }
            `}</style>
        </nav>
    );
};

export default Navbar;