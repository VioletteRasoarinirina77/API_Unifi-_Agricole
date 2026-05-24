echo ============================================================
echo    AGRICULTURE MADAGASCAR - LANCEMENT
echo ============================================================
echo.

set PROJECT_ROOT=%CD%

:: ============================================================
:: VERIFICATION PYTHON
:: ============================================================
echo [1/6] Verification Python...
python --version >nul 2>&1
if errorlevel 1 (
    echo Erreur: Python non trouve
    pause
    exit /b 1
)
echo OK Python
echo.

:: ============================================================
:: VERIFICATION NODE.JS
:: ============================================================
echo [2/6] Verification Node.js...
node --version >nul 2>&1
if errorlevel 1 (
    echo Erreur: Node.js non trouve
    echo Veuillez installer Node.js depuis https://nodejs.org/
    pause
    exit /b 1
)
echo OK Node.js
echo.

:: ============================================================
:: ACTIVATION ENVIRONNEMENT PYTHON
:: ============================================================
echo [3/6] Activation environnement Python...

if exist "%PROJECT_ROOT%\venv\Scripts\activate.bat" (
    call "%PROJECT_ROOT%\venv\Scripts\activate.bat"
    echo Environnement Python active
) else (
    echo Creation environnement Python...
    python -m venv venv
    call "%PROJECT_ROOT%\venv\Scripts\activate.bat"
)
echo.

:: ============================================================
:: VERIFICATION MODELE
:: ============================================================
echo [4/6] Verification modeles ML...

if exist "%PROJECT_ROOT%\microservices\prediction-service\models\yield_model.pkl" (
    echo Modeles existants
) else (
    echo Entrainement des modeles...
    cd /d "%PROJECT_ROOT%\microservices\prediction-service"
    python train.py
    cd /d "%PROJECT_ROOT%"
)
echo.

:: ============================================================
:: DEMARRAGE MICROSERVICES
:: ============================================================
echo [5/6] Demarrage des microservices...

start "Region Service" /min cmd /c "cd /d "%PROJECT_ROOT%\microservices\region-service" && python -m uvicorn main:app --port 8001 --host 0.0.0.0"
start "Prediction Service" /min cmd /c "cd /d "%PROJECT_ROOT%\microservices\prediction-service" && python -m uvicorn main:app --port 8002 --host 0.0.0.0"
start "Recommendation Service" /min cmd /c "cd /d "%PROJECT_ROOT%\microservices\recommendation-service" && python -m uvicorn main:app --port 8003 --host 0.0.0.0"
start "Analytics Service" /min cmd /c "cd /d "%PROJECT_ROOT%\microservices\analytics-service" && python -m uvicorn main:app --port 8004 --host 0.0.0.0"

echo    Region Service (8001)
echo    Prediction Service (8002)
echo    Recommendation Service (8003)
echo    Analytics Service (8004)
echo.

:: ============================================================
:: DEMARRAGE API GATEWAY
:: ============================================================
echo [6/6] Demarrage des services web...

if exist "%PROJECT_ROOT%\api-gateway\index.js" (
    cd /d "%PROJECT_ROOT%\api-gateway"
    if not exist "node_modules" (
        echo Installation des dependances Gateway...
        call npm install
    )
    start "API Gateway" /min cmd /c "node index.js"
    cd /d "%PROJECT_ROOT%"
    echo API Gateway demarre sur port 5000
) else (
    echo API Gateway non trouve - creation...
    mkdir api-gateway 2>nul
    cd /d "%PROJECT_ROOT%\api-gateway"
    
    echo const express = require('express'); > index.js
    echo const app = express(); >> index.js
    echo app.use(require('cors')()); >> index.js
    echo app.use(express.json()); >> index.js
    echo app.get('/', (req, res) =^> res.json({name: 'API Gateway', status: 'running'})); >> index.js
    echo app.get('/health', (req, res) =^> res.json({status: 'healthy'})); >> index.js
    echo app.listen(5000, () =^> console.log('Gateway on port 5000')); >> index.js
    echo { "name": "gateway", "scripts": { "start": "node index.js" }, "dependencies": { "express": "^4.18.2", "cors": "^2.8.5" } } > package.json
    
    call npm install
    start "API Gateway" /min cmd /c "node index.js"
    cd /d "%PROJECT_ROOT%"
    echo API Gateway cree et demarre
)

echo.

:: ============================================================
:: DEMARRAGE FRONTEND REACT
:: ============================================================
echo Demarrage du frontend React...

:: Vérifier si le dossier frontend existe
if exist "%PROJECT_ROOT%\frontend" (
    cd /d "%PROJECT_ROOT%\frontend"
    
    :: Vérifier si node_modules existe
    if not exist "node_modules" (
        echo Installation des dependances React...
        call npm install
    )
    
    :: Démarrer React et ouvrir le navigateur
    echo Demarrage de React sur http://localhost:3000
    start "React Frontend" /min cmd /c "npm start"
    
    cd /d "%PROJECT_ROOT%"
    echo Frontend React demarre
) else if exist "%PROJECT_ROOT%\client" (
    cd /d "%PROJECT_ROOT%\client"
    
    if not exist "node_modules" (
        echo Installation des dependances React...
        call npm install
    )
    
    echo Demarrage de React sur http://localhost:3000
    start "React Frontend" /min cmd /c "npm start"
    
    cd /d "%PROJECT_ROOT%"
    echo Frontend React demarre
) else (
    echo ATTENTION: Dossier frontend ou client non trouve!
    echo Veuillez creer votre application React dans:
    echo - %PROJECT_ROOT%\frontend
    echo - ou %PROJECT_ROOT%\client
    echo.
    echo Pour creer une app React:
    echo   npx create-react-app frontend
)

echo.

:: ============================================================
:: AFFICHAGE FINAL
:: ============================================================
echo ============================================================
echo    SERVICES DEMARRES
echo ============================================================
echo.
echo ACCES:
echo.
echo    Frontend React:       http://localhost:3000
echo    API Gateway:          http://localhost:5000
echo    API Docs:             http://localhost:5000/docs
echo.
echo    Region Service:       http://localhost:8001
echo    Prediction Service:   http://localhost:8002/docs
echo    Recommendation:       http://localhost:8003
echo    Analytics:            http://localhost:8004
echo.
echo ============================================================

:: Attendre que les services soient prêts
timeout /t 3 /nobreak >nul

:: Ouvrir le navigateur sur le frontend React
echo Ouverture du navigateur...
start http://localhost:3000

echo.
echo Appuyez sur une touche pour fermer cette fenetre
pause >nul