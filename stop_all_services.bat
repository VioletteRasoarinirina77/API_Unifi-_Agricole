@echo off
title Agriculture Madagascar - Arrêt des services
color 0C

echo ============================================================
echo    🛑 ARRÊT DE TOUS LES SERVICES
echo ============================================================
echo.

:: ============================================================
:: 1. ARRÊT DES CONTENEURS DOCKER
:: ============================================================
echo [1/3] Arrêt des conteneurs Docker...

if exist "docker-compose.yml" (
    docker-compose down
    echo ✅ Conteneurs Docker arrêtés
) else (
    echo ⚠️ docker-compose.yml non trouvé
)
echo.

:: ============================================================
:: 2. ARRÊT DES PROCESSUS PYTHON (uvicorn)
:: ============================================================
echo [2/3] Arrêt des microservices Python...

taskkill /f /im python.exe /fi "windowtitle eq Region Service" >nul 2>&1
taskkill /f /im python.exe /fi "windowtitle eq Prediction Service" >nul 2>&1
taskkill /f /im python.exe /fi "windowtitle eq Recommendation Service" >nul 2>&1
taskkill /f /im python.exe /fi "windowtitle eq Analytics Service" >nul 2>&1
taskkill /f /im python.exe /fi "windowtitle eq Temporal Worker" >nul 2>&1

echo ✅ Microservices Python arrêtés
echo.

:: ============================================================
:: 3. ARRÊT DES PROCESSUS NODE.JS
:: ============================================================
echo [3/3] Arrêt des services Node.js...

taskkill /f /im node.exe /fi "windowtitle eq API Gateway" >nul 2>&1
taskkill /f /im node.exe /fi "windowtitle eq Frontend" >nul 2>&1

echo ✅ Services Node.js arrêtés
echo.

:: ============================================================
:: FIN
:: ============================================================
echo ============================================================
echo    ✅ TOUS LES SERVICES SONT ARRÊTÉS
echo ============================================================
echo.
pause