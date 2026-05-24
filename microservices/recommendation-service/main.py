# microservices/recommendation-service/main.py
# VERSION CORRIGÉE - Utilise les modèles de prediction-service

from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, Field
from typing import List, Dict, Optional
import pandas as pd
import numpy as np
import os
import joblib
from datetime import datetime
from cachetools import TTLCache
import warnings
warnings.filterwarnings('ignore')

app = FastAPI(title="Recommendation Service", version="3.0")

# =========================================================
# SÉCURITÉ
# =========================================================
security = HTTPBearer()
API_KEY = os.getenv("API_KEY", "agriculture-secret-key-2024")

def verify_token(credentials: HTTPAuthorizationCredentials = Depends(security)):
    token = credentials.credentials
    if token != API_KEY:
        raise HTTPException(status_code=401, detail="Token invalide")
    return token

# =========================================================
# CACHE
# =========================================================
cache = TTLCache(maxsize=200, ttl=600)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# =========================================================
# CHARGEMENT DES MODÈLES DEPUIS PREDICTION-SERVICE
# =========================================================

class RecommendationEngine:
    def __init__(self):
        self.models_loaded = False
        self.yield_model = None
        self.risk_model = None
        self.encoders = None
        self.scaler = None
        self.culture_requirements = None
        self.region_climate = None
        self.absolute_rules = None
        self.feature_cols = None
        self.risk_inverse = None
        self.all_cultures = []
        
        self.load_models()
        self.load_knowledge_base()
    
    def load_models(self):
        """Charge les modèles depuis prediction-service/models/"""
        
        # Chemins possibles pour les modèles
        model_paths = [
            'models/',  # local dans recommendation-service
            '../prediction-service/models/',  # relatif
            '../../prediction-service/models/',
            './models/',
            '/app/models/'
        ]
        
        for base_path in model_paths:
            try:
                yield_path = os.path.join(base_path, 'yield_model.pkl')
                risk_path = os.path.join(base_path, 'risk_model.pkl')
                encoders_path = os.path.join(base_path, 'encoders.pkl')
                scaler_path = os.path.join(base_path, 'scaler.pkl')
                
                if os.path.exists(yield_path) and os.path.exists(risk_path):
                    self.yield_model = joblib.load(yield_path)
                    self.risk_model = joblib.load(risk_path)
                    self.encoders = joblib.load(encoders_path)
                    self.scaler = joblib.load(scaler_path)
                    
                    # Charger les métadonnées si disponibles
                    req_path = os.path.join(base_path, 'culture_requirements.pkl')
                    if os.path.exists(req_path):
                        self.culture_requirements = joblib.load(req_path)
                        self.all_cultures = list(self.culture_requirements.keys())
                    
                    climate_path = os.path.join(base_path, 'region_climate.pkl')
                    if os.path.exists(climate_path):
                        self.region_climate = joblib.load(climate_path)
                    
                    rules_path = os.path.join(base_path, 'absolute_rules.pkl')
                    if os.path.exists(rules_path):
                        self.absolute_rules = joblib.load(rules_path)
                    
                    features_path = os.path.join(base_path, 'feature_cols.pkl')
                    if os.path.exists(features_path):
                        self.feature_cols = joblib.load(features_path)
                    
                    risk_inv_path = os.path.join(base_path, 'risk_inverse.pkl')
                    if os.path.exists(risk_inv_path):
                        self.risk_inverse = joblib.load(risk_inv_path)
                    
                    self.models_loaded = True
                    print(f"✅ Modèles chargés depuis {base_path}")
                    print(f"   • Cultures: {len(self.all_cultures)}")
                    print(f"   • Régions: {len(self.region_climate) if self.region_climate else 0}")
                    return
                    
            except Exception as e:
                print(f"⚠️ Erreur chargement depuis {base_path}: {e}")
                continue
        
        print("❌ Aucun modèle trouvé! Utilisation du mode fallback")
        self.init_fallback()
    
    def init_fallback(self):
        """Initialise le mode fallback avec données par défaut"""
        self.all_cultures = [
            'Riz', 'Maïs', 'Manioc', 'Vanille', 'Girofle', 'Café', 
            'Haricot', 'Pomme de terre', 'Arachide', 'Patate douce', 
            'Cacao', 'Ylang-Ylang', 'Blé', 'Banane'
        ]
        
        self.culture_requirements = {
            'Pomme de terre': {'temp_min': 12, 'temp_max': 22, 'soil_types': ['Volcanique']},
            'Riz': {'temp_min': 20, 'temp_max': 35, 'soil_types': ['Argileux']},
            'Maïs': {'temp_min': 18, 'temp_max': 33, 'soil_types': ['Sableux']},
        }
        
        self.region_climate = {
            'Vakinankaratra': {'temp_avg': 17, 'rain_avg': 900, 'soil': 'Volcanique'},
            'Analamanga': {'temp_avg': 22, 'rain_avg': 1100, 'soil': 'Argileux'},
            'Alaotra Mangoro': {'temp_avg': 24, 'rain_avg': 1200, 'soil': 'Argileux'},
            'Boeny': {'temp_avg': 28, 'rain_avg': 1000, 'soil': 'Sableux'},
            'Menabe': {'temp_avg': 31, 'rain_avg': 550, 'soil': 'Sableux'},
            'Androy': {'temp_avg': 33, 'rain_avg': 400, 'soil': 'Sableux'},
        }
        
        self.absolute_rules = {
            'Vanille': {'forbidden_regions': ['Androy', 'Menabe']},
            'Pomme de terre': {'allowed_regions': ['Vakinankaratra', 'Analamanga']}
        }
    
    def load_knowledge_base(self):
        """Charge les données historiques du dataset"""
        csv_paths = [
            '../../data/agriculture_dataset.csv',
            '../data/agriculture_dataset.csv',
            'data/agriculture_dataset.csv',
            '/app/data/agriculture_dataset.csv'
        ]
        
        self.historical_data = {}
        
        for path in csv_paths:
            if os.path.exists(path):
                try:
                    df = pd.read_csv(path)
                    df.columns = df.columns.str.strip()
                    df['rendement_par_ha'] = df['rendement_tonne'] / df['surface_ha']
                    
                    for region in df['region'].unique():
                        if region not in self.historical_data:
                            self.historical_data[region] = {}
                        region_df = df[df['region'] == region]
                        
                        for season in df['saison'].unique():
                            season_df = region_df[region_df['saison'] == season]
                            if len(season_df) > 0:
                                crops = {}
                                for _, row in season_df.iterrows():
                                    culture = row['culture']
                                    if culture not in crops:
                                        crops[culture] = {
                                            'yield': row['rendement_par_ha'],
                                            'risk': row['risque']
                                        }
                                self.historical_data[region][season] = crops
                    
                    print(f"✅ Base historique chargée: {len(self.historical_data)} régions")
                    return
                except Exception as e:
                    print(f"⚠️ Erreur chargement dataset: {e}")
        
        print("⚠️ Aucune donnée historique trouvée")
    
    def predict_culture(self, region: str, culture: str, season: str) -> Dict:
        """Prédit la performance d'une culture"""
        
        # Vérifier les règles absolues
        if self.absolute_rules and culture in self.absolute_rules:
            rules = self.absolute_rules[culture]
            if 'forbidden_regions' in rules and region in rules['forbidden_regions']:
                return {
                    'culture': culture,
                    'adapted': False,
                    'yield': 0,
                    'risk': 'Élevé',
                    'confidence': 0,
                    'reason': f"{culture} non cultivable dans {region}"
                }
            if 'allowed_regions' in rules and region not in rules['allowed_regions']:
                return {
                    'culture': culture,
                    'adapted': False,
                    'yield': 0,
                    'risk': 'Élevé',
                    'confidence': 0,
                    'reason': f"{culture} cultivable uniquement dans {', '.join(rules['allowed_regions'])}"
                }
        
        # Chercher dans les données historiques d'abord
        if region in self.historical_data and season in self.historical_data[region]:
            if culture in self.historical_data[region][season]:
                hist = self.historical_data[region][season][culture]
                return {
                    'culture': culture,
                    'adapted': True,
                    'yield': hist['yield'],
                    'risk': hist['risk'],
                    'confidence': 0.85,
                    'reason': self.generate_reason(culture, hist['yield'], hist['risk'], region, season),
                    'source': 'historical'
                }
        
        # Utiliser les modèles ML si disponibles
        if self.models_loaded and self.yield_model:
            return self.predict_with_ml(region, culture, season)
        
        # Fallback: estimation basée sur les requirements
        return self.estimate_from_requirements(region, culture, season)
    
    def predict_with_ml(self, region: str, culture: str, season: str) -> Dict:
        """Prédiction avec les modèles ML"""
        try:
            # Obtenir les caractéristiques
            climate = self.region_climate.get(region, {})
            temp_avg = climate.get('temp_avg', 25)
            rain_avg = climate.get('rain_avg', 1000)
            soil = climate.get('soil', 'Argileux')
            
            req = self.culture_requirements.get(culture, {})
            
            # Calculer compatibilités
            temp_compat = self.calc_temp_compat(temp_avg, req)
            rain_compat = self.calc_rain_compat(rain_avg, req)
            soil_compat = 1.0 if soil in req.get('soil_types', []) else 0.5
            
            # Créer feature vector
            feature_dict = {
                'region': region,
                'saison': season,
                'culture': culture,
                'type_sol': soil,
                'temperature': temp_avg,
                'pluie_mm': rain_avg,
                'surface_ha': 1.0,
                'temp_compatibility': temp_compat,
                'rain_compatibility': rain_compat,
                'soil_compatibility': soil_compat,
                'region_compatibility': 1.0,
                'global_compatibility': temp_compat * rain_compat * soil_compat,
                'stress_hydrique': 1 if rain_avg < 600 else 0,
                'stress_temp': 1 if temp_avg < 18 or temp_avg > 32 else 0
            }
            
            # Prédire
            X = pd.DataFrame([feature_dict])
            
            # Encoder
            for col in ['region', 'saison', 'culture', 'type_sol']:
                if col in self.encoders and X[col].iloc[0] in self.encoders[col].classes_:
                    X[col] = self.encoders[col].transform(X[col])
                else:
                    X[col] = 0
            
            # Sélectionner features
            if self.feature_cols:
                X = X[[c for c in self.feature_cols if c in X.columns]]
            
            # Normaliser
            X_scaled = self.scaler.transform(X)
            
            # Prédictions
            predicted_yield = max(0.1, float(self.yield_model.predict(X_scaled)[0]))
            risk_code = int(self.risk_model.predict(X_scaled)[0])
            
            risk_map = {0: 'Faible', 1: 'Moyen', 2: 'Élevé'}
            risk = risk_map.get(risk_code, 'Moyen')
            
            return {
                'culture': culture,
                'adapted': True,
                'yield': round(predicted_yield, 2),
                'risk': risk,
                'confidence': min(0.95, max(0.5, predicted_yield / 8.0)),
                'reason': self.generate_reason(culture, predicted_yield, risk, region, season),
                'source': 'ml'
            }
            
        except Exception as e:
            print(f"Erreur ML pour {culture}: {e}")
            return self.estimate_from_requirements(region, culture, season)
    
    def estimate_from_requirements(self, region: str, culture: str, season: str) -> Dict:
        """Estimation basée sur les requirements"""
        req = self.culture_requirements.get(culture, {})
        climate = self.region_climate.get(region, {})
        
        if not req or not climate:
            return {
                'culture': culture,
                'adapted': True,
                'yield': 3.0,
                'risk': 'Moyen',
                'confidence': 0.6,
                'reason': f"Estimation générale pour {region}",
                'source': 'estimate'
            }
        
        # Calculer score d'adaptation
        temp = climate.get('temp_avg', 25)
        temp_ok = req.get('temp_min', 0) <= temp <= req.get('temp_max', 50)
        
        soil = climate.get('soil', '')
        soil_ok = soil in req.get('soil_types', [])
        
        adapted = temp_ok and soil_ok
        
        # Estimer rendement
        base_yield = req.get('base_yield', 3.0)
        temp_factor = 1.0 if temp_ok else 0.7
        soil_factor = 1.0 if soil_ok else 0.8
        
        estimated_yield = base_yield * temp_factor * soil_factor
        
        return {
            'culture': culture,
            'adapted': adapted,
            'yield': round(estimated_yield, 2),
            'risk': 'Faible' if adapted else 'Moyen',
            'confidence': 0.7,
            'reason': self.generate_reason(culture, estimated_yield, 'Moyen', region, season),
            'source': 'estimate'
        }
    
    def calc_temp_compat(self, temp: float, req: Dict) -> float:
        if not req:
            return 0.7
        t_min = req.get('temp_min', 15)
        t_max = req.get('temp_max', 35)
        if temp < t_min:
            return max(0, 1 - (t_min - temp) / t_min)
        elif temp > t_max:
            return max(0, 1 - (temp - t_max) / t_max)
        return 1.0
    
    def calc_rain_compat(self, rain: float, req: Dict) -> float:
        if not req:
            return 0.7
        r_min = req.get('rain_min', 500)
        if rain < r_min:
            return max(0, rain / r_min)
        return 1.0
    
    def generate_reason(self, culture: str, yield_val: float, risk: str, region: str, season: str) -> str:
        if yield_val >= 5:
            return f"🏆 Excellente performance! {yield_val} t/ha en saison {season}"
        elif yield_val >= 4:
            return f"✅ Très bon potentiel: {yield_val} t/ha à {region}"
        elif yield_val >= 3:
            return f"📈 Bon rendement de {yield_val} t/ha. Risque {risk.lower()}"
        elif risk == "Faible":
            return f"🛡️ Rendement stable de {yield_val} t/ha avec risque faible"
        else:
            return f"🌾 Rendement de {yield_val} t/ha pour {culture}"
    
    def recommend(self, region: str, season: str, limit: int = 5, 
                  min_yield: float = None, exclude_high_risk: bool = False) -> List[Dict]:
        """Génère les recommandations"""
        
        cache_key = f"{region}_{season}_{limit}_{min_yield}_{exclude_high_risk}"
        if cache_key in cache:
            return cache[cache_key]
        
        predictions = []
        for culture in self.all_cultures:
            pred = self.predict_culture(region, culture, season)
            if pred['adapted'] and pred['yield'] > 0:
                predictions.append(pred)
        
        # Appliquer filtres
        if min_yield:
            predictions = [p for p in predictions if p['yield'] >= min_yield]
        if exclude_high_risk:
            predictions = [p for p in predictions if p['risk'] != 'Élevé']
        
        # Trier
        predictions.sort(key=lambda x: (x['yield'], x['confidence']), reverse=True)
        
        # Ajouter rang
        for i, p in enumerate(predictions[:limit]):
            p['rank'] = i + 1
        
        results = predictions[:limit]
        cache[cache_key] = results
        
        return results

# =========================================================
# INITIALISATION
# =========================================================
engine = RecommendationEngine()

# =========================================================
# MODÈLES PYDANTIC
# =========================================================

class RecommendRequest(BaseModel):
    region: str
    season: str = Field(..., pattern="^(Pluvieuse|Sèche|Froide)$")
    limit: int = Field(5, ge=1, le=20)
    min_yield: Optional[float] = None
    exclude_high_risk: bool = False

# =========================================================
# ENDPOINTS
# =========================================================

@app.get("/")
async def root():
    return {
        "service": "Recommendation Service v3.0",
        "status": "running",
        "models_loaded": engine.models_loaded,
        "cultures": len(engine.all_cultures),
        "regions": len(engine.region_climate) if engine.region_climate else 0,
        "timestamp": datetime.now().isoformat()
    }

@app.get("/health")
async def health():
    return {"status": "healthy", "models_loaded": engine.models_loaded}

@app.post("/recommend")
async def recommend(request: RecommendRequest, token: str = Depends(verify_token)):
    """Endpoint de recommandation"""
    
    # Vérifier région
    if engine.region_climate and request.region not in engine.region_climate:
        available = list(engine.region_climate.keys())[:10]
        raise HTTPException(404, f"Région '{request.region}' non trouvée. Disponibles: {available}")
    
    # Générer recommandations
    recommendations = engine.recommend(
        region=request.region,
        season=request.season,
        limit=request.limit,
        min_yield=request.min_yield,
        exclude_high_risk=request.exclude_high_risk
    )
    
    if not recommendations:
        return {
            "region": request.region,
            "season": request.season,
            "recommendations": [],
            "best_culture": None,
            "total_available": 0,
            "metadata": {"message": "Aucune culture trouvée"},
            "timestamp": datetime.now().isoformat()
        }
    
    avg_yield = np.mean([r['yield'] for r in recommendations])
    
    return {
        "region": request.region,
        "season": request.season,
        "recommendations": recommendations,
        "best_culture": recommendations[0]['culture'],
        "total_available": len(recommendations),
        "metadata": {
            "avg_yield_top5": round(avg_yield, 2),
            "models_loaded": engine.models_loaded,
            "filters": {"min_yield": request.min_yield, "exclude_high_risk": request.exclude_high_risk}
        },
        "timestamp": datetime.now().isoformat()
    }

if __name__ == "__main__":
    import uvicorn
    print("\n" + "="*60)
    print("🚀 RECOMMENDATION SERVICE V3.0")
    print("="*60)
    print(f"📊 Modèles ML: {'✅ Chargés' if engine.models_loaded else '❌ Fallback'}")
    print(f"🌾 Cultures: {len(engine.all_cultures)}")
    print(f"📍 Régions: {len(engine.region_climate) if engine.region_climate else 0}")
    print("="*60)
    print("🌐 http://localhost:8003")
    print("="*60 + "\n")
    
    uvicorn.run(app, host="0.0.0.0", port=8003)