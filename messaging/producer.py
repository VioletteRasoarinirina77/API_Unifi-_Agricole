# messaging/producer.py
# VERSION AMÉLIORÉE - AVEC RETRY, LOGGING, GESTION D'ERREURS

from kafka import KafkaProducer
import json
import uuid
import logging
import time
from datetime import datetime
from typing import Dict, Any, Optional
from dataclasses import dataclass, asdict

# Configuration logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

@dataclass
class KafkaMessage:
    """Structure standard des messages Kafka"""
    id: str
    type: str
    data: Dict[str, Any]
    timestamp: str
    source: str = "agriculture-platform"
    version: str = "1.0"

class MessageProducer:
    """Producteur Kafka avec retry et monitoring"""
    
    def __init__(
        self, 
        bootstrap_servers: str = 'localhost:9092',
        retry_count: int = 3,
        retry_delay: float = 1.0
    ):
        self.bootstrap_servers = bootstrap_servers
        self.retry_count = retry_count
        self.retry_delay = retry_delay
        self.producer = None
        self._connect()
    
    def _connect(self):
        """Établit la connexion Kafka avec retry"""
        for attempt in range(self.retry_count):
            try:
                self.producer = KafkaProducer(
                    bootstrap_servers=self.bootstrap_servers,
                    value_serializer=lambda v: json.dumps(v).encode('utf-8'),
                    acks='all',
                    retries=3,
                    max_in_flight_requests_per_connection=1,
                    compression_type='gzip'
                )
                logger.info(f"✅ MessageProducer connecté à Kafka sur {self.bootstrap_servers}")
                return
            except Exception as e:
                logger.warning(f"Tentative {attempt + 1}/{self.retry_count} échouée: {e}")
                if attempt < self.retry_count - 1:
                    time.sleep(self.retry_delay)
                else:
                    logger.error("❌ Impossible de se connecter à Kafka")
                    raise
    
    def _send_message(self, topic: str, message: Dict[str, Any]) -> str:
        """Envoie un message avec validation"""
        if not self.producer:
            raise ConnectionError("Kafka producer non initialisé")
        
        try:
            future = self.producer.send(topic, value=message)
            record_metadata = future.get(timeout=10)
            logger.info(f"📤 Message envoyé | topic={topic} | partition={record_metadata.partition} | offset={record_metadata.offset}")
            return message.get('id', 'unknown')
        except Exception as e:
            logger.error(f"❌ Erreur envoi Kafka: {e}")
            raise
    
    # ============================================
    # ENVOI PRÉDICTION
    # ============================================
    
    def send_prediction(self, prediction_data: Dict[str, Any]) -> str:
        """Envoie une prédiction dans Kafka"""
        message = KafkaMessage(
            id=str(uuid.uuid4()),
            type="prediction.created",
            data=prediction_data,
            timestamp=datetime.now().isoformat()
        )
        return self._send_message('predictions', asdict(message))
    
    # ============================================
    # ENVOI ANALYTICS
    # ============================================
    
    def send_analytics_request(self, request_type: str, params: Dict[str, Any]) -> str:
        """Envoie une requête analytics"""
        message = KafkaMessage(
            id=str(uuid.uuid4()),
            type=f"analytics.{request_type}",
            data={"request_type": request_type, "params": params},
            timestamp=datetime.now().isoformat()
        )
        return self._send_message('analytics', asdict(message))
    
    # ============================================
    # ENVOI NOTIFICATION
    # ============================================
    
    def send_notification(self, notification: Dict[str, Any]) -> str:
        """Envoie une notification"""
        message = KafkaMessage(
            id=str(uuid.uuid4()),
            type="notification.sent",
            data=notification,
            timestamp=datetime.now().isoformat()
        )
        return self._send_message('notifications', asdict(message))
    
    # ============================================
    # ENVOI RAPPORT
    # ============================================
    
    def send_report_event(self, report_data: Dict[str, Any]) -> str:
        """Envoie un événement de rapport"""
        message = KafkaMessage(
            id=str(uuid.uuid4()),
            type="report.generated",
            data=report_data,
            timestamp=datetime.now().isoformat()
        )
        return self._send_message('reports', asdict(message))
    
    # ============================================
    # ENVOI ALERTE
    # ============================================
    
    def send_alert(self, alert_data: Dict[str, Any]) -> str:
        """Envoie une alerte"""
        message = KafkaMessage(
            id=str(uuid.uuid4()),
            type="alert.triggered",
            data=alert_data,
            timestamp=datetime.now().isoformat()
        )
        return self._send_message('alerts', asdict(message))
    
    # ============================================
    # FERMETURE
    # ============================================
    
    def close(self):
        """Ferme la connexion Kafka"""
        if self.producer:
            self.producer.flush()
            self.producer.close()
            logger.info("✅ Kafka Producer fermé")

# ============================================
# TEST
# ============================================

if __name__ == "__main__":
    producer = MessageProducer()
    
    # Test prédiction
    producer.send_prediction({
        'region': 'Alaotra Mangoro',
        'culture': 'Riz',
        'season': 'Pluvieuse',
        'surface_ha': 5,
        'rendement_estime': 22.5,
        'risque': 'Faible'
    })
    
    # Test analytics
    producer.send_analytics_request("global_statistics", {"region": "Analamanga"})
    
    # Test rapport
    producer.send_report_event({"report_id": "test-123", "format": "pdf"})
    
    producer.close()