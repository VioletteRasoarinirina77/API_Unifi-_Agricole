// src/components/LoadingSpinner.js
import React from "react";

const LoadingSpinner = ({ message = "Chargement en cours..." }) => {
    return (
        <div className="loading-container">
            <div className="spinner"></div>
            <p style={{ marginTop: "20px", color: "var(--gray-600)" }}>{message}</p>
            <p style={{ fontSize: "12px", color: "var(--gray-400)", marginTop: "8px" }}>
                Connexion aux microservices...
            </p>
        </div>
    );
};

export default LoadingSpinner;