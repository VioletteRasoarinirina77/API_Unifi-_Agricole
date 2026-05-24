# orchestration/kafka_producer.py
# PRODUCER KAFKA AVEC GESTION D'ERREURS

from kafka import KafkaProducer
import json
import logging
import uuid
from datetime import datetime

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

producer = None

try:
    producer = KafkaProducer(
        bootstrap_servers="localhost:9092",
        value_serializer=lambda v: json.dumps(v).encode("utf-8"),
        acks='all',
        retries=3
    )
    logger.info("✅ Kafka Producer connecté")
except Exception as e:
    logger.error(f"❌ Erreur connexion Kafka: {e}")

def publish_event(topic: str, event: dict):
    """Publie un événement dans Kafka"""
    if not producer:
        logger.warning("⚠️ Kafka non disponible, événement non envoyé")
        return False
    
    try:
        # Ajouter un ID si absent
        if "id" not in event:
            event["id"] = str(uuid.uuid4())
        if "timestamp" not in event:
            event["timestamp"] = datetime.now().isoformat()
        
        producer.send(topic, event)
        producer.flush()
        logger.info(f"📡 Événement envoyé -> {topic} | id={event.get('id')}")
        return True
        
    except Exception as e:
        logger.error(f"❌ Erreur envoi Kafka: {e}")
        return False