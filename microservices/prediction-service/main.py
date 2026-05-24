# microservices/prediction-service/main.py - VERSION CORRIGÉE AVEC RÈGLES MÉTIER

from fastapi import FastAPI, HTTPException, Depends, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, Field
from typing import Dict, Optional, List
import pandas as pd
import numpy as np
import joblib
import os
import json
import uuid
from datetime import datetime
import warnings
warnings.filterwarnings('ignore')

# Kafka
try:
    from kafka import KafkaProducer
    KAFKA_AVAILABLE = True
except ImportError:
    KAFKA_AVAILABLE = False

app = FastAPI(title="Prediction Service", version="2.0")

# ============================================
# VÉRITÉ TERRAIN - RÈGLES OBLIGATOIRES (déplacées au début)
# ============================================
# Ces règles sont NON NÉGOCIABLES - elles surclassent le ML

GROUND_TRUTH_RULES = {
    'Vanille': {
        'regions_allowed': ['Sava', 'Analanjirofo', 'Diana', 'Atsinanana'],
        'regions_forbidden': ['Androy', 'Atsimo Andrefana', 'Menabe', 'Analamanga', 'Vakinankaratra', 'Itasy', 'Haute Matsiatra', 'Ihorombe', 'Anosy', 'Melaky', 'Boeny'],
        'temp_min': 22, 'temp_max': 30,
        'rain_min': 1200,
        'saison_forbidden': ['Sèche'],
        'raison_non_adaptation': "❌ La vanille n'est PAS cultivable dans cette région. Elle nécessite un climat chaud (22-30°C) et très humide (>1200mm/an) toute l'année. À Madagascar, la vanille est uniquement cultivée dans les régions du Nord-Est: Sava, Analanjirofo, Diana et Atsinanana.",
        'raison_adaptee': "✅ Conditions favorables pour la vanille: climat chaud et humide, région réputée pour sa vanille de qualité."
    },
    'Pomme de terre': {
        'regions_allowed': ['Vakinankaratra', 'Itasy', 'Analamanga', 'Amoron\'i Mania', 'Haute Matsiatra'],
        'regions_forbidden': ['Androy', 'Atsimo Andrefana', 'Boeny', 'Menabe', 'Melaky', 'Sava', 'Analanjirofo'],
        'temp_max': 22,
        'saison_adaptee': ['Froide', 'Pluvieuse'],
        'raison_non_adaptation': "❌ La pomme de terre nécessite un climat frais (température < 22°C). Cette région est trop chaude pour cette culture.",
        'raison_adaptee': "✅ Climat frais idéal pour la pomme de terre."
    },
    'Girofle': {
        'regions_allowed': ['Sava', 'Analanjirofo', 'Atsinanana', 'Diana', 'Vatovavy', 'Fitovinany'],
        'regions_forbidden': ['Androy', 'Atsimo Andrefana', 'Menabe', 'Ihorombe', 'Anosy', 'Boeny'],
        'min_rain': 1200,
        'saison_forbidden': ['Sèche'],
        'raison_non_adaptation': "❌ Le girofle nécessite un climat très humide (>1200mm/an). Cette région est trop sèche.",
        'raison_adaptee': "✅ Conditions humides idéales pour le girofle."
    },
    'Café': {
        'regions_allowed': ['Vakinankaratra', 'Amoron\'i Mania', 'Haute Matsiatra', 'Vatovavy', 'Fitovinany'],
        'regions_forbidden': ['Androy', 'Atsimo Andrefana', 'Boeny', 'Menabe', 'Melaky'],
        'min_rain': 1200,
        'temp_max': 26,
        'raison_non_adaptation': "❌ Le café d'altitude nécessite un climat frais et humide. Cette région ne convient pas.",
        'raison_adaptee': "✅ Conditions idéales pour la culture du café."
    },
    'Riz': {
        'rain_min': 600,
        'saison_adaptee': ['Pluvieuse'],
    }
}

# Risque ÉLEVÉ forcé pour certaines combinaisons
FORCED_HIGH_RISK_RULES = [
    {'culture': 'Riz', 'region': 'Androy', 'saison': 'Sèche', 'raison': "⚠️ Culture du riz dans le sud en saison sèche = échec certain sans irrigation intensive. Risque TRÈS ÉLEVÉ.", 'adaptee': True},
    {'culture': 'Vanille', 'region': 'Androy', 'saison': 'Sèche', 'raison': "❌ Vanille totalement inadaptée au climat aride du sud.", 'adaptee': False},
    {'culture': 'Vanille', 'region': 'Analamanga', 'saison': 'Sèche', 'raison': "❌ Vanille inadaptée aux Hautes Terres (températures trop fraîches).", 'adaptee': False},
    {'culture': 'Vanille', 'region': 'Vakinankaratra', 'saison': 'Sèche', 'raison': "❌ Vanille inadaptée aux Hautes Terres (températures trop fraîches).", 'adaptee': False},
    {'culture': 'Pomme de terre', 'region': 'Androy', 'saison': 'Sèche', 'raison': "❌ Pomme de terre nécessite un climat frais, impossible dans le sud aride.", 'adaptee': False},
]

# ============================================
# FONCTION D'APPLICATION DES RÈGLES MÉTIER
# ============================================

def apply_ground_truth_rules(region: str, culture: str, season: str, surface: float, ml_result: Dict = None) -> Dict:
    """
    Applique les règles de vérité terrain.
    Ces règles surclassent TOUJOURS les prédictions ML.
    """
    
    # ============================================
    # Règle 1: Vérifier les combinaisons à risque forcé
    # ============================================
    for rule in FORCED_HIGH_RISK_RULES:
        if rule.get('culture') == culture and rule.get('region') == region:
            if 'saison' not in rule or rule.get('saison') == season:
                # Calculer un rendement très bas si culture non adaptée
                base_yield = get_base_yield(culture)
                if rule.get('adaptee', False):
                    adjusted_yield = base_yield * 0.5
                else:
                    adjusted_yield = base_yield * 0.1
                
                return {
                    'rendement_total': round(adjusted_yield * surface, 2),
                    'rendement_par_ha': round(adjusted_yield, 2),
                    'risque': 'Élevé',
                    'culture_adaptee': rule.get('adaptee', False),
                    'ml_overridden': True,
                    'explanation': rule.get('raison', f"Risque élevé pour {culture} à {region}"),
                    'rule_applied': f"Règle de risque forcé"
                }
    
    # ============================================
    # Règle 2: Vérifier si culture interdite dans cette région
    # ============================================
    if culture in GROUND_TRUTH_RULES:
        rules = GROUND_TRUTH_RULES[culture]
        
        # Vérifier région interdite
        if 'regions_forbidden' in rules and region in rules['regions_forbidden']:
            base_yield = get_base_yield(culture)
            adjusted_yield = base_yield * 0.1
            
            return {
                'rendement_total': round(adjusted_yield * surface, 2),
                'rendement_par_ha': round(adjusted_yield, 2),
                'risque': 'Élevé',
                'culture_adaptee': False,
                'ml_overridden': True,
                'explanation': rules.get('raison_non_adaptation', f"❌ La culture de {culture} n'est pas adaptée à la région {region}"),
                'rule_applied': f"{culture} interdit dans {region}"
            }
        
        # Vérifier région autorisée (liste blanche)
        if 'regions_allowed' in rules and region not in rules['regions_allowed']:
            base_yield = get_base_yield(culture)
            adjusted_yield = base_yield * 0.1
            
            return {
                'rendement_total': round(adjusted_yield * surface, 2),
                'rendement_par_ha': round(adjusted_yield, 2),
                'risque': 'Élevé',
                'culture_adaptee': False,
                'ml_overridden': True,
                'explanation': rules.get('raison_non_adaptation', f"❌ {culture} n'est cultivé(e) que dans {', '.join(rules['regions_allowed'])}"),
                'rule_applied': f"{culture} pas dans liste blanche"
            }
        
        # Vérifier saison interdite
        if 'saison_forbidden' in rules and season in rules['saison_forbidden']:
            base_yield = get_base_yield(culture)
            adjusted_yield = base_yield * 0.3
            
            return {
                'rendement_total': round(adjusted_yield * surface, 2),
                'rendement_par_ha': round(adjusted_yield, 2),
                'risque': 'Élevé',
                'culture_adaptee': False,
                'ml_overridden': True,
                'explanation': f"❌ La culture de {culture} n'est pas adaptée à la saison {season}. Saison recommandée: {', '.join(rules.get('saison_adaptee', ['Pluvieuse']))}",
                'rule_applied': f"Saison {season} interdite pour {culture}"
            }
    
    # ============================================
    # Si aucune règle ne s'applique, utiliser le résultat ML ou fallback
    # ============================================
    if ml_result:
        result = ml_result.copy()
        result['ml_overridden'] = False
        
        # Ajouter une explication positive si disponible
        if culture in GROUND_TRUTH_RULES and 'raison_adaptee' in GROUND_TRUTH_RULES[culture]:
            result['explanation'] = GROUND_TRUTH_RULES[culture]['raison_adaptee']
        else:
            result['explanation'] = f"✅ {culture} est adapté(e) à la région {region} en saison {season} selon les données disponibles."
        
        return result
    else:
        # Fallback simple
        base_yield = get_base_yield(culture)
        return {
            'rendement_total': round(base_yield * surface, 2),
            'rendement_par_ha': round(base_yield, 2),
            'risque': 'Moyen',
            'culture_adaptee': True,
            'ml_overridden': False,
            'explanation': f"✅ {culture} est généralement adapté(e) à la région {region}.",
        }


def get_base_yield(culture: str) -> float:
    """Rendement de base par culture (t/ha)"""
    base_yields = {
        'Riz': 4.5, 'Maïs': 3.5, 'Manioc': 2.5, 'Haricot': 2.0,
        'Pomme de terre': 4.0, 'Arachide': 1.8, 'Tomate': 3.0,
        'Vanille': 1.5, 'Girofle': 1.8, 'Café': 1.2,
        'Blé': 2.0, 'Patate douce': 2.0, 'Cacao': 1.2, 
        'Ylang-Ylang': 0.8, 'Banane': 2.5
    }
    return base_yields.get(culture, 2.5)


# ============================================
# SÉCURITÉ - BEARER TOKEN
# ============================================
security = HTTPBearer(auto_error=False)
API_KEY = os.getenv("API_KEY", "agriculture-secret-key-2024")

def verify_token(credentials: HTTPAuthorizationCredentials = Depends(security)):
    """Vérifie le token Bearer"""
    if credentials is None:
        raise HTTPException(status_code=401, detail="Not authenticated")
    token = credentials.credentials
    if token != API_KEY:
        raise HTTPException(status_code=401, detail="Token invalide")
    return token


# ============================================
# CORS
# ============================================
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ============================================
# KAFKA PRODUCER
# ============================================
producer = None
if KAFKA_AVAILABLE:
    try:
        producer = KafkaProducer(
            bootstrap_servers=os.getenv("KAFKA_BROKER", "localhost:9092"),
            value_serializer=lambda v: json.dumps(v).encode("utf-8")
        )
        print("✅ Kafka Producer connecté")
    except Exception as e:
        print(f"⚠️ Kafka non disponible: {e}")

def publish_prediction_event(prediction_data: dict):
    """Publie l'événement de prédiction dans Kafka"""
    if producer:
        try:
            event = {
                "id": str(uuid.uuid4()),
                "event": "prediction.created",
                "payload": prediction_data,
                "source": "prediction-service",
                "timestamp": datetime.now().isoformat()
            }
            producer.send("predictions-topic", value=event)
            producer.flush()
            print(f"📤 Événement publié: prediction.created")
        except Exception as e:
            print(f"⚠️ Erreur Kafka: {e}")


# ============================================
# MODÈLES
# ============================================
class ModelManager:
    def __init__(self):
        self.models_loaded = False
        self.yield_model = None
        self.risk_model = None
        self.encoders = None
        self.scaler = None
        self._load_models()
    
    def _load_models(self):
        current_dir = os.path.dirname(os.path.abspath(__file__))
        search_paths = [
            os.path.join(current_dir, 'models'),
            os.path.join(current_dir, '../prediction-service/models'),
            './models'
        ]
        for path in search_paths:
            if os.path.exists(os.path.join(path, 'yield_model.pkl')):
                try:
                    self.yield_model = joblib.load(os.path.join(path, 'yield_model.pkl'))
                    self.risk_model = joblib.load(os.path.join(path, 'risk_model.pkl'))
                    self.encoders = joblib.load(os.path.join(path, 'encoders.pkl'))
                    self.scaler = joblib.load(os.path.join(path, 'scaler.pkl'))
                    self.models_loaded = True
                    print(f"✅ Modèles chargés depuis: {path}")
                    return
                except Exception as e:
                    print(f"⚠️ Erreur chargement: {e}")
        print("⚠️ Mode fallback activé (modèles ML non disponibles)")
    
    def predict(self, region: str, culture: str, season: str, surface: float) -> Dict:
        """
        Prédiction avec application OBLIGATOIRE des règles métier.
        Les règles métier surclassent TOUJOURS le ML.
        """
        
        # Étape 1: Obtenir la prédiction ML ou fallback
        if self.models_loaded:
            try:
                ml_result = self._predict_ml(region, culture, season, surface)
            except Exception as e:
                print(f"Erreur ML: {e}, utilisation fallback")
                ml_result = self._predict_fallback(region, culture, season, surface)
        else:
            ml_result = self._predict_fallback(region, culture, season, surface)
        
        # Étape 2: Appliquer les règles métier (ELLES SURCLASSENT LE ML)
        final_result = apply_ground_truth_rules(region, culture, season, surface, ml_result)
        
        return final_result
    
    def _predict_ml(self, region, culture, season, surface):
        # Vérifier si les valeurs existent dans les encodeurs
        if region not in self.encoders['region'].classes_:
            return self._predict_fallback(region, culture, season, surface)
        
        climate = self._get_climate(region, season)
        soil = self._get_soil(region)
        
        input_data = pd.DataFrame([[
            region, season, culture, climate['temp'], climate['pluie'], soil, surface
        ]], columns=['region', 'saison', 'culture', 'temperature', 'pluie_mm', 'type_sol', 'surface_ha'])
        
        # Encodage
        for col in ['region', 'saison', 'culture', 'type_sol']:
            input_data[col] = self.encoders[col].transform([input_data[col].iloc[0]])
        
        # Normalisation
        input_data[['temperature', 'pluie_mm', 'surface_ha']] = self.scaler.transform(
            input_data[['temperature', 'pluie_mm', 'surface_ha']]
        )
        
        rendement = float(self.yield_model.predict(input_data)[0])
        risque_code = int(self.risk_model.predict(input_data)[0])
        
        risk_map = {0: 'Faible', 1: 'Moyen', 2: 'Élevé'}
        risque = risk_map.get(risque_code, 'Moyen')
        
        return {
            'rendement_total': round(rendement, 2),
            'rendement_par_ha': round(rendement / surface, 2),
            'risque': risque,
            'culture_adaptee': True  # Par défaut, le ML suppose adapté
        }
    
    def _predict_fallback(self, region, culture, season, surface):
        """Prédiction de secours basée sur des règles simples"""
        yield_ha = get_base_yield(culture)
        
        # Ajustement selon la saison
        if season == 'Sèche' and culture == 'Riz':
            yield_ha *= 0.5
        elif season == 'Pluvieuse':
            yield_ha *= 1.1
        
        # Ajustement selon la région
        if region in ['Androy', 'Atsimo Andrefana']:
            if culture in ['Vanille', 'Girofle', 'Pomme de terre']:
                yield_ha *= 0.1
                risque = 'Élevé'
                adaptee = False
            else:
                yield_ha *= 0.7
                risque = 'Élevé'
                adaptee = True
        elif region in ['Sava', 'Analanjirofo'] and culture in ['Vanille', 'Girofle']:
            yield_ha *= 1.2
            risque = 'Faible'
            adaptee = True
        else:
            risque = 'Moyen'
            adaptee = True
        
        return {
            'rendement_total': round(yield_ha * surface, 2),
            'rendement_par_ha': round(yield_ha, 2),
            'risque': risque,
            'culture_adaptee': adaptee
        }
    
    def _get_climate(self, region, season):
        climate_db = {
            ('Alaotra Mangoro', 'Pluvieuse'): {'temp': 24, 'pluie': 1200},
            ('Alaotra Mangoro', 'Sèche'): {'temp': 27, 'pluie': 200},
            ('Alaotra Mangoro', 'Froide'): {'temp': 20, 'pluie': 300},
            ('Analamanga', 'Pluvieuse'): {'temp': 22, 'pluie': 1000},
            ('Analamanga', 'Sèche'): {'temp': 25, 'pluie': 150},
            ('Analamanga', 'Froide'): {'temp': 18, 'pluie': 200},
            ('Vakinankaratra', 'Pluvieuse'): {'temp': 20, 'pluie': 900},
            ('Vakinankaratra', 'Sèche'): {'temp': 22, 'pluie': 200},
            ('Vakinankaratra', 'Froide'): {'temp': 17, 'pluie': 150},
            ('Androy', 'Pluvieuse'): {'temp': 30, 'pluie': 300},
            ('Androy', 'Sèche'): {'temp': 33, 'pluie': 150},
            ('Androy', 'Froide'): {'temp': 28, 'pluie': 100},
            ('Sava', 'Pluvieuse'): {'temp': 26, 'pluie': 1600},
            ('Sava', 'Sèche'): {'temp': 28, 'pluie': 400},
            ('Analanjirofo', 'Pluvieuse'): {'temp': 26, 'pluie': 1400},
            ('Analanjirofo', 'Sèche'): {'temp': 28, 'pluie': 350},
        }
        return climate_db.get((region, season), {'temp': 25, 'pluie': 800})
    
    def _get_soil(self, region):
        soil_db = {
            'Alaotra Mangoro': 'Argileux',
            'Analamanga': 'Limoneux',
            'Androy': 'Sableux',
            'Vakinankaratra': 'Argileux',
            'Sava': 'Humifère',
            'Analanjirofo': 'Humifère',
            'Boeny': 'Sableux',
            'Menabe': 'Sableux',
            'Atsimo Andrefana': 'Sableux',
            'Diana': 'Humifère',
            'Itasy': 'Volcanique',
            'Haute Matsiatra': 'Argileux',
        }
        return soil_db.get(region, 'Argileux')


model_manager = ModelManager()


# ============================================
# MODÈLES PYDANTIC
# ============================================
class PredictionRequest(BaseModel):
    region: str
    culture: str
    season: str = Field(..., pattern="^(Pluvieuse|Sèche|Froide)$")
    surface_ha: float = Field(..., gt=0, le=1000)


class PredictionResponse(BaseModel):
    request_id: str
    region: str
    culture: str
    season: str
    surface_ha: float
    rendement_total: float
    rendement_par_ha: float
    risque: str
    culture_adaptee: bool
    ml_overridden: Optional[bool] = False
    explanation: Optional[str] = None
    timestamp: str


# ============================================
# ENDPOINTS PUBLICS (sans auth)
# ============================================
@app.get("/")
async def root():
    return {"service": "Prediction Service", "version": "2.0", "status": "running"}


@app.get("/health")
async def health():
    return {"status": "healthy", "models_loaded": model_manager.models_loaded}


@app.get("/cultures")
async def get_cultures():
    """Retourne la liste des cultures supportées"""
    return {
        "cultures": ["Riz", "Maïs", "Manioc", "Haricot", "Pomme de terre", "Vanille", "Arachide", "Girofle", "Café", "Blé", "Patate douce", "Cacao", "Ylang-Ylang", "Banane"],
        "count": 14
    }


@app.get("/regions")
async def get_regions():
    """Retourne la liste des régions supportées"""
    return {
        "regions": ["Alaotra Mangoro", "Analamanga", "Vakinankaratra", "Boeny", "Menabe", "Androy", "Sava", "Analanjirofo", "Sofia", "Haute Matsiatra", "Atsimo Andrefana", "Diana", "Itasy", "Amoron'i Mania", "Ihorombe", "Bongolava", "Melaky", "Vatovavy", "Fitovinany", "Atsinanana", "Betsiboka", "Anosy"],
        "count": 22
    }


@app.get("/info")
async def get_info():
    """Retourne les informations complètes"""
    return {
        "models_loaded": model_manager.models_loaded,
        "regions": await get_regions(),
        "cultures": await get_cultures(),
        "seasons": ["Pluvieuse", "Sèche", "Froide"]
    }


# ============================================
# ENDPOINT PROTÉGÉ (avec Bearer Token)
# ============================================
@app.post("/predict")
async def predict(
    request: PredictionRequest,
    background_tasks: BackgroundTasks,
    token: str = Depends(verify_token)
):
    """Prédiction avec authentification Bearer Token et règles métier"""
    
    result = model_manager.predict(
        request.region, request.culture, request.season, request.surface_ha
    )
    
    response = {
        "request_id": f"pred_{np.random.randint(1000, 9999)}",
        "region": request.region,
        "culture": request.culture,
        "season": request.season,
        "surface_ha": request.surface_ha,
        "rendement_total": result['rendement_total'],
        "rendement_par_ha": result['rendement_par_ha'],
        "risque": result['risque'],
        "culture_adaptee": result['culture_adaptee'],
        "ml_overridden": result.get('ml_overridden', False),
        "explanation": result.get('explanation'),
        "timestamp": datetime.now().isoformat()
    }
    
    # Publier dans Kafka en arrière-plan
    background_tasks.add_task(publish_prediction_event, response)
    
    return response


# Endpoint de test
@app.get("/predict/test")
async def test_predict(token: str = Depends(verify_token)):
    """Endpoint de test pour vérifier que le service répond"""
    return {"message": "Prediction service is working", "status": "ok"}


if __name__ == "__main__":
    import uvicorn
    print("=" * 60)
    print("🚀 Service de prédiction démarré sur http://0.0.0.0:8002")
    print("=" * 60)
    print("📋 Règles métier chargées:")
    print("   • Vanille: uniquement Sava, Analanjirofo, Diana, Atsinanana")
    print("   • Pomme de terre: uniquement régions fraîches (Vakinankaratra, Itasy, etc.)")
    print("   • Girofle: uniquement régions humides du Nord-Est")
    print("   • Café: uniquement régions d'altitude")
    print("   • Riz: risque élevé à Androy en saison sèche")
    print("=" * 60)
    uvicorn.run(app, host="0.0.0.0", port=8002)