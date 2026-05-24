# orchestration/activities.py
# VERSION COMPLÈTE - UNIFIE LES 4 MICROSERVICES

from temporalio import activity
import httpx
import asyncio
from datetime import datetime
from typing import Dict, Any, Optional
import logging

# Import Kafka producer
from kafka_producer import publish_event

# Configuration
REGION_SERVICE = "http://localhost:8001"
PREDICTION_SERVICE = "http://localhost:8002"
RECOMMENDATION_SERVICE = "http://localhost:8003"
ANALYTICS_SERVICE = "http://localhost:8004"

API_KEY = "agriculture-secret-key-2024"

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# =========================================================
# VALIDATION RÉGION
# =========================================================

@activity.defn
async def validate_region(region: str) -> bool:
    """Valide qu'une région existe dans Region Service"""
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(
                f"{REGION_SERVICE}/regions/{region}",
                headers={"Authorization": f"Bearer {API_KEY}"}
            )
            if response.status_code == 200:
                logger.info(f"✅ Région validée: {region}")
                return True
            else:
                logger.warning(f"❌ Région invalide: {region}")
                return False
    except Exception as e:
        logger.error(f"Erreur validation région: {e}")
        return False

# =========================================================
# OBTENIR CLIMAT
# =========================================================

@activity.defn
async def get_climate_data(region: str, season: str) -> Dict[str, Any]:
    """Récupère les données climatiques"""
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(
                f"{REGION_SERVICE}/regions/{region}/climate",
                params={"season": season},
                headers={"Authorization": f"Bearer {API_KEY}"}
            )
            if response.status_code == 200:
                data = response.json()
                logger.info(f"🌤️ Climat récupéré pour {region} en {season}")
                return data
            else:
                return {"temperature": 25, "rainfall": 800}
    except Exception as e:
        logger.error(f"Erreur climat: {e}")
        return {"temperature": 25, "rainfall": 800}

# =========================================================
# PRÉDICTION RENDEMENT
# =========================================================

@activity.defn
async def make_prediction(
    region: str,
    culture: str,
    season: str,
    surface_ha: float
) -> Dict[str, Any]:
    """Appelle Prediction Service pour la prédiction"""
    payload = {
        "region": region,
        "culture": culture,
        "season": season,
        "surface_ha": surface_ha
    }
    
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                f"{PREDICTION_SERVICE}/predict",
                json=payload,
                headers={"Authorization": f"Bearer {API_KEY}"}
            )
            
            if response.status_code == 200:
                result = response.json()
                logger.info(f"🔮 Prédiction faite: {region}/{culture} -> {result.get('rendement_total', 0)} tonnes")
                return result
            else:
                logger.error(f"Erreur prédiction: {response.status_code}")
                return {"error": "Prediction failed", "status_code": response.status_code}
    except Exception as e:
        logger.error(f"Erreur appel prediction: {e}")
        return {"error": str(e)}

# =========================================================
# RECOMMANDATION
# =========================================================

@activity.defn
async def get_recommendations(region: str, season: str, limit: int = 5) -> Dict[str, Any]:
    """Appelle Recommendation Service"""
    payload = {
        "region": region,
        "season": season,
        "limit": limit
    }
    
    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            response = await client.post(
                f"{RECOMMENDATION_SERVICE}/recommend",
                json=payload,
                headers={"Authorization": f"Bearer {API_KEY}"}
            )
            
            if response.status_code == 200:
                result = response.json()
                logger.info(f"🎯 Recommandations obtenues pour {region} en {season}")
                return result
            else:
                logger.error(f"Erreur recommandation: {response.status_code}")
                return {"error": "Recommendation failed"}
    except Exception as e:
        logger.error(f"Erreur appel recommendation: {e}")
        return {"error": str(e)}

# =========================================================
# ANALYTICS
# =========================================================

@activity.defn
async def log_to_analytics(data: Dict[str, Any]) -> bool:
    """Envoie les données à Analytics Service"""
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.post(
                f"{ANALYTICS_SERVICE}/analytics/log",
                json=data,
                headers={"Authorization": f"Bearer {API_KEY}"}
            )
            
            if response.status_code == 200:
                logger.info(f"📊 Analytics log: succès")
                return True
            else:
                logger.warning(f"⚠️ Analytics log: {response.status_code}")
                return False
    except Exception as e:
        logger.error(f"Erreur analytics: {e}")
        return False

# =========================================================
# ANALYTICS STATISTICS
# =========================================================

@activity.defn
async def get_statistics() -> Dict[str, Any]:
    """Récupère les statistiques globales"""
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            response = await client.get(
                f"{ANALYTICS_SERVICE}/analytics/statistics",
                headers={"Authorization": f"Bearer {API_KEY}"}
            )
            
            if response.status_code == 200:
                result = response.json()
                logger.info(f"📈 Statistiques récupérées")
                return result
            else:
                return {"error": "Statistics unavailable"}
    except Exception as e:
        logger.error(f"Erreur statistiques: {e}")
        return {"error": str(e)}

# =========================================================
# PUBLICATION KAFKA
# =========================================================

@activity.defn
async def publish_prediction_to_kafka(prediction_data: Dict[str, Any]) -> bool:
    """Publie la prédiction dans Kafka"""
    try:
        event = {
            "id": str(uuid.uuid4()),
            "type": "prediction.created",
            "data": prediction_data,
            "source": "temporal-workflow",
            "timestamp": datetime.now().isoformat()
        }
        
        publish_event("predictions-topic", event)
        logger.info(f"📤 Prédiction publiée dans Kafka")
        return True
    except Exception as e:
        logger.error(f"Erreur publication Kafka: {e}")
        return False

# =========================================================
# ENRICHIR PRÉDICTION
# =========================================================

@activity.defn
async def enrich_prediction(
    prediction: Dict[str, Any],
    climate: Dict[str, Any]
) -> Dict[str, Any]:
    """Enrichit la prédiction avec des données supplémentaires"""
    enriched = prediction.copy()
    enriched["climate_info"] = climate
    enriched["enriched_at"] = datetime.now().isoformat()
    logger.info(f"✨ Prédiction enrichie")
    return enriched

# =========================================================
# SEND NOTIFICATION
# =========================================================

@activity.defn
async def send_notification(notification_data: Dict[str, Any]) -> bool:
    """Envoie une notification (email/webhook)"""
    try:
        # Simuler envoi notification
        logger.info(f"🔔 Notification envoyée: {notification_data.get('message', 'No message')}")
        return True
    except Exception as e:
        logger.error(f"Erreur notification: {e}")
        return False