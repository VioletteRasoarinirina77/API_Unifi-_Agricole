# microservices/region-service/main.py
# VERSION FINALE - AVEC SÉCURITÉ BEARER TOKEN + KAFKA

from fastapi import FastAPI, HTTPException, Depends, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from typing import List, Dict, Optional
import pandas as pd
import numpy as np
import os
import json
import uuid
from datetime import datetime
from cachetools import TTLCache
import warnings
warnings.filterwarnings('ignore')

# Kafka
try:
    from kafka import KafkaProducer
    KAFKA_AVAILABLE = True
except ImportError:
    KAFKA_AVAILABLE = False

app = FastAPI(title="Region Service", version="2.0")

# =========================================================
# SÉCURITÉ - BEARER TOKEN
# =========================================================
security = HTTPBearer()
API_KEY = os.getenv("API_KEY", "agriculture-secret-key-2024")

def verify_token(credentials: HTTPAuthorizationCredentials = Depends(security)):
    """Vérifie le token Bearer"""
    token = credentials.credentials
    if token != API_KEY:
        raise HTTPException(status_code=401, detail="Token invalide")
    return token

# Endpoints publics (sans authentification)
PUBLIC_ENDPOINTS = ["/health", "/"]

# =========================================================
# CACHE
# =========================================================
cache = TTLCache(maxsize=100, ttl=300)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# =========================================================
# KAFKA PRODUCER
# =========================================================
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

def publish_event(event_name: str, payload: dict):
    """Publie un événement dans Kafka"""
    if producer:
        try:
            event = {
                "id": str(uuid.uuid4()),
                "event": event_name,
                "payload": payload,
                "source": "region-service",
                "timestamp": datetime.now().isoformat()
            }
            producer.send("regions-topic", value=event)
            producer.flush()
            print(f"📤 Événement publié: {event_name}")
        except Exception as e:
            print(f"⚠️ Erreur Kafka: {e}")

# =========================================================
# CHARGEMENT DES DONNÉES
# =========================================================

def load_real_data():
    """Charge les données depuis agriculture_dataset.csv"""
    csv_paths = [
        '../../data/agriculture_dataset.csv',
        '../data/agriculture_dataset.csv',
        'data/agriculture_dataset.csv',
        '/app/data/agriculture_dataset.csv',
        '../../../data/agriculture_dataset.csv'
    ]
    
    for path in csv_paths:
        if os.path.exists(path):
            df = pd.read_csv(path)
            df.columns = df.columns.str.strip()
            df = df.fillna(0)
            df['rendement_par_ha'] = df['rendement_tonne'] / df['surface_ha']
            df['saison_index'] = df['saison'].map({'Pluvieuse': 0, 'Sèche': 1, 'Froide': 2})
            print(f"✅ Données chargées depuis: {path}")
            print(f"   {len(df)} lignes, {len(df['region'].unique())} régions")
            return df
    
    print("⚠️ Fichier CSV non trouvé, utilisation données statiques")
    return None

df = load_real_data()

# =========================================================
# DONNÉES CLIMATIQUES SAISONNIÈRES
# =========================================================

SEASONAL_CLIMATE = {
    'Alaotra Mangoro': {'Pluvieuse': {'temp': 24, 'rain': 1200}, 'Sèche': {'temp': 27, 'rain': 700}, 'Froide': {'temp': 20, 'rain': 500}},
    'Analamanga': {'Pluvieuse': {'temp': 22, 'rain': 1100}, 'Sèche': {'temp': 25, 'rain': 600}, 'Froide': {'temp': 18, 'rain': 850}},
    'Vakinankaratra': {'Pluvieuse': {'temp': 20, 'rain': 1000}, 'Sèche': {'temp': 23, 'rain': 700}, 'Froide': {'temp': 17, 'rain': 900}},
    'Boeny': {'Pluvieuse': {'temp': 28, 'rain': 1000}, 'Sèche': {'temp': 31, 'rain': 500}, 'Froide': {'temp': 26, 'rain': 600}},
    'Menabe': {'Pluvieuse': {'temp': 29, 'rain': 950}, 'Sèche': {'temp': 31, 'rain': 550}, 'Froide': {'temp': 27, 'rain': 500}},
    'Androy': {'Pluvieuse': {'temp': 30, 'rain': 600}, 'Sèche': {'temp': 33, 'rain': 400}, 'Froide': {'temp': 28, 'rain': 350}},
}

# =========================================================
# CONSTRUCTION DONNÉES RÉGIONALES
# =========================================================

REGIONS_DATA = {}

if df is not None:
    for region in df['region'].unique():
        region_df = df[df['region'] == region]
        
        # Statistiques par saison
        season_stats = {}
        for season in ['Pluvieuse', 'Sèche', 'Froide']:
            season_df = region_df[region_df['saison'] == season]
            if len(season_df) > 0:
                season_stats[season] = {
                    'avg_yield': round((season_df['rendement_tonne'] / season_df['surface_ha']).mean(), 2),
                    'total_surface': round(season_df['surface_ha'].sum(), 2),
                    'risk_dominant': season_df['risque'].mode().iloc[0] if len(season_df) > 0 else 'Moyen',
                    'cultures_count': season_df['culture'].nunique()
                }
            else:
                season_stats[season] = {'avg_yield': 0, 'total_surface': 0, 'risk_dominant': 'N/A', 'cultures_count': 0}
        
        REGIONS_DATA[region] = {
            'districts': region_df['district'].unique().tolist(),
            'soil': region_df['type_sol'].mode().iloc[0] if len(region_df) > 0 else 'Argileux',
            'climate_avg': {'temp': round(region_df['temperature'].mean(), 1), 'rain': round(region_df['pluie_mm'].mean(), 0)},
            'cultures': region_df['culture'].unique().tolist(),
            'avg_yield': round((region_df['rendement_tonne'] / region_df['surface_ha']).mean(), 2),
            'total_surface': round(region_df['surface_ha'].sum(), 2),
            'season_stats': season_stats,
            'risk_distribution': region_df['risque'].value_counts().to_dict(),
            'total_records': len(region_df)
        }
    print(f"✅ {len(REGIONS_DATA)} régions chargées")
else:
    print("⚠️ Mode fallback - données statiques")
    REGIONS_DATA = {
        'Alaotra Mangoro': {'districts': ['Ambatondrazaka'], 'soil': 'Argileux', 'climate_avg': {'temp': 24, 'rain': 1200}, 
                            'cultures': ['Riz', 'Maïs'], 'avg_yield': 4.5, 'total_surface': 100, 'season_stats': {}, 
                            'risk_distribution': {'Faible': 80, 'Moyen': 20}, 'total_records': 10}
    }

# =========================================================
# ENDPOINTS PUBLICS (sans authentification)
# =========================================================

@app.get("/")
async def root():
    return {
        "service": "Region Service",
        "version": "2.0",
        "status": "running",
        "regions_count": len(REGIONS_DATA),
        "data_loaded": df is not None,
        "auth_required": True,
        "timestamp": datetime.now().isoformat()
    }

@app.get("/health")
async def health():
    return {
        "status": "healthy", 
        "service": "region-service", 
        "regions_loaded": len(REGIONS_DATA),
        "data_loaded": df is not None
    }

# =========================================================
# ENDPOINTS PROTÉGÉS (avec Bearer Token)
# =========================================================

@app.get("/regions")
async def get_regions(token: str = Depends(verify_token)):
    """Liste toutes les régions disponibles (protégé)"""
    cache_key = "all_regions"
    if cache_key in cache:
        return cache[cache_key]
    
    result = {
        "total": len(REGIONS_DATA),
        "regions": list(REGIONS_DATA.keys()),
        "details": {
            region: {
                "soil": REGIONS_DATA[region]['soil'],
                "avg_yield": REGIONS_DATA[region]['avg_yield'],
                "cultures_count": len(REGIONS_DATA[region]['cultures'])
            }
            for region in REGIONS_DATA
        },
        "timestamp": datetime.now().isoformat()
    }
    
    cache[cache_key] = result
    publish_event("regions.listed", {"total": len(REGIONS_DATA)})
    return result

@app.get("/regions/{region}")
async def get_region(region: str, token: str = Depends(verify_token)):
    """Informations détaillées sur une région (protégé)"""
    if region not in REGIONS_DATA:
        raise HTTPException(404, f"Région '{region}' non trouvée")
    
    publish_event("region.details", {"region": region})
    return REGIONS_DATA[region]

@app.get("/regions/{region}/climate")
async def get_climate(region: str, season: str = "Pluvieuse", token: str = Depends(verify_token)):
    """Données climatiques par saison (protégé)"""
    if region not in REGIONS_DATA:
        raise HTTPException(404, "Région non trouvée")
    
    if region in SEASONAL_CLIMATE and season in SEASONAL_CLIMATE[region]:
        climate_data = SEASONAL_CLIMATE[region][season]
    else:
        climate_data = {'temp': REGIONS_DATA[region]['climate_avg']['temp'], 'rain': REGIONS_DATA[region]['climate_avg']['rain']}
    
    season_stat = REGIONS_DATA[region]['season_stats'].get(season, {})
    
    return {
        "region": region,
        "season": season,
        "temperature": climate_data['temp'],
        "rainfall": climate_data['rain'],
        "soil_type": REGIONS_DATA[region]['soil'],
        "expected_yield": season_stat.get('avg_yield', REGIONS_DATA[region]['avg_yield']),
        "risk_level": season_stat.get('risk_dominant', 'Moyen')
    }

@app.get("/regions/{region}/cultures")
async def get_region_cultures(region: str, season: Optional[str] = None, token: str = Depends(verify_token)):
    """Liste des cultures possibles (protégé)"""
    if region not in REGIONS_DATA:
        raise HTTPException(404, "Région non trouvée")
    
    if season and df is not None:
        season_cultures = df[(df['region'] == region) & (df['saison'] == season)]['culture'].unique().tolist()
        return {
            "region": region,
            "season": season,
            "cultures": season_cultures,
            "count": len(season_cultures)
        }
    
    return {
        "region": region,
        "cultures": REGIONS_DATA[region]['cultures'],
        "count": len(REGIONS_DATA[region]['cultures'])
    }

@app.get("/regions/compare")
async def compare_regions(region1: str, region2: str, season: str = "Pluvieuse", token: str = Depends(verify_token)):
    """Compare deux régions (protégé)"""
    if region1 not in REGIONS_DATA or region2 not in REGIONS_DATA:
        raise HTTPException(404, "Région non trouvée")
    
    publish_event("regions.compared", {"region1": region1, "region2": region2})
    
    return {
        "season": season,
        "region1": {
            "name": region1,
            "avg_yield": REGIONS_DATA[region1]['avg_yield'],
            "soil": REGIONS_DATA[region1]['soil']
        },
        "region2": {
            "name": region2,
            "avg_yield": REGIONS_DATA[region2]['avg_yield'],
            "soil": REGIONS_DATA[region2]['soil']
        },
        "recommendation": f"Pour la saison {season}, {region1 if REGIONS_DATA[region1]['avg_yield'] > REGIONS_DATA[region2]['avg_yield'] else region2} a un meilleur rendement"
    }

@app.get("/statistics")
async def get_statistics(token: str = Depends(verify_token)):
    """Statistiques globales (protégé)"""
    total_surface = sum(REGIONS_DATA[r]['total_surface'] for r in REGIONS_DATA)
    avg_yield_all = sum(REGIONS_DATA[r]['avg_yield'] for r in REGIONS_DATA) / len(REGIONS_DATA) if REGIONS_DATA else 0
    
    top_regions = sorted(REGIONS_DATA.items(), key=lambda x: x[1]['avg_yield'], reverse=True)[:5]
    
    result = {
        "total_regions": len(REGIONS_DATA),
        "total_surface_ha": round(total_surface, 2),
        "average_yield_all": round(avg_yield_all, 2),
        "top_regions": [{"region": r, "avg_yield": data['avg_yield'], "rank": i+1} for i, (r, data) in enumerate(top_regions)],
        "timestamp": datetime.now().isoformat()
    }
    
    publish_event("statistics.requested", {"total_regions": len(REGIONS_DATA)})
    return result

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)