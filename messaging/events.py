# messaging/events.py
# VERSION AMÉLIORÉE - AVEC VALIDATION ET SÉRIALISATION

from enum import Enum
from dataclasses import dataclass, field, asdict
from datetime import datetime
from typing import Any, Dict, Optional, Callable, List
import json
import uuid
import logging

logger = logging.getLogger(__name__)

# ============================================
# TYPES D'ÉVÉNEMENTS
# ============================================

class EventType(Enum):
    """Types d'événements disponibles"""
    
    # Prediction
    PREDICTION_CREATED = "prediction.created"
    PREDICTION_COMPLETED = "prediction.completed"
    PREDICTION_FAILED = "prediction.failed"
    
    # Analytics
    ANALYTICS_REQUESTED = "analytics.requested"
    ANALYTICS_COMPLETED = "analytics.completed"
    
    # Reporting
    REPORT_GENERATED = "report.generated"
    REPORT_DOWNLOADED = "report.downloaded"
    
    # Dashboard
    DASHBOARD_LOADED = "dashboard.loaded"
    
    # Alert
    ALERT_TRIGGERED = "alert.triggered"
    ALERT_RESOLVED = "alert.resolved"
    
    # Cache
    CACHE_REFRESHED = "cache.refreshed"
    
    # Service
    SERVICE_STARTED = "service.started"
    SERVICE_STOPPED = "service.stopped"
    SERVICE_HEALTH = "service.health"
    
    # User
    USER_LOGIN = "user.login"
    USER_LOGOUT = "user.logout"


# ============================================
# STRUCTURE STANDARD D'ÉVÉNEMENT
# ============================================

@dataclass
class Event:
    """Structure standard d'événement"""
    id: str
    type: EventType
    data: Dict[str, Any]
    timestamp: datetime
    source: str
    correlation_id: Optional[str] = None
    version: str = "1.0"
    
    def to_dict(self) -> Dict[str, Any]:
        """Convertit l'événement en dictionnaire"""
        return {
            "id": self.id,
            "type": self.type.value,
            "data": self.data,
            "timestamp": self.timestamp.isoformat(),
            "source": self.source,
            "correlation_id": self.correlation_id,
            "version": self.version
        }
    
    def to_json(self) -> str:
        """Convertit l'événement en JSON"""
        return json.dumps(self.to_dict(), default=str)
    
    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'Event':
        """Crée un événement depuis un dictionnaire"""
        return cls(
            id=data.get("id", str(uuid.uuid4())),
            type=EventType(data["type"]),
            data=data["data"],
            timestamp=datetime.fromisoformat(data["timestamp"]),
            source=data.get("source", "unknown"),
            correlation_id=data.get("correlation_id"),
            version=data.get("version", "1.0")
        )


# ============================================
# EVENT BUS
# ============================================

class EventBus:
    """Bus d'événements utilisant Kafka"""
    
    # Mapping EventType -> topic Kafka
    TOPIC_MAPPING = {
        # Predictions
        EventType.PREDICTION_CREATED: "predictions",
        EventType.PREDICTION_COMPLETED: "predictions",
        EventType.PREDICTION_FAILED: "predictions",
        
        # Analytics
        EventType.ANALYTICS_REQUESTED: "analytics",
        EventType.ANALYTICS_COMPLETED: "analytics",
        
        # Reports
        EventType.REPORT_GENERATED: "reports",
        EventType.REPORT_DOWNLOADED: "reports",
        
        # Dashboard
        EventType.DASHBOARD_LOADED: "dashboard",
        
        # Alerts
        EventType.ALERT_TRIGGERED: "alerts",
        EventType.ALERT_RESOLVED: "alerts",
        
        # Cache
        EventType.CACHE_REFRESHED: "cache",
        
        # Service
        EventType.SERVICE_STARTED: "services",
        EventType.SERVICE_STOPPED: "services",
        EventType.SERVICE_HEALTH: "health",
        
        # User
        EventType.USER_LOGIN: "users",
        EventType.USER_LOGOUT: "users"
    }
    
    def __init__(self, producer):
        """
        Args:
            producer: Instance de MessageProducer
        """
        self.producer = producer
        self._local_callbacks: Dict[str, List[Callable]] = {}
        logger.info("✅ EventBus initialisé")
    
    def _get_topic(self, event_type: EventType) -> str:
        """Retourne le topic Kafka pour un type d'événement"""
        return self.TOPIC_MAPPING.get(event_type, "events")
    
    # ============================================
    # ÉMISSION
    # ============================================
    
    def emit(self, event: Event) -> Dict[str, Any]:
        """Émet un événement dans Kafka"""
        try:
            topic = self._get_topic(event.type)
            payload = event.to_dict()
            
            # Envoi via le producer Kafka
            if self.producer:
                # Utiliser la méthode générique d'envoi
                self.producer._send_message(topic, payload)
            
            # Exécuter callbacks locaux
            key = event.type.value
            if key in self._local_callbacks:
                for callback in self._local_callbacks[key]:
                    try:
                        callback(payload)
                    except Exception as e:
                        logger.error(f"Erreur callback local {key}: {e}")
            
            logger.info(f"📡 Event émis | topic={topic} | type={event.type.value}")
            return payload
            
        except Exception as e:
            logger.error(f"❌ Erreur émission événement: {e}")
            raise
    
    # ============================================
    # ABONNEMENT LOCAL
    # ============================================
    
    def on(self, event_type: EventType, callback: Callable):
        """S'abonne localement à un type d'événement"""
        key = event_type.value
        if key not in self._local_callbacks:
            self._local_callbacks[key] = []
        self._local_callbacks[key].append(callback)
        logger.info(f"👂 Abonnement local à '{key}'")
    
    def on_multiple(self, event_types: List[EventType], callback: Callable):
        """S'abonne à plusieurs types d'événements"""
        for event_type in event_types:
            self.on(event_type, callback)
    
    def on_all(self, callback: Callable):
        """S'abonne à tous les événements"""
        for event_type in EventType:
            self.on(event_type, callback)
    
    # ============================================
    # CRÉATION D'ÉVÉNEMENTS
    # ============================================
    
    @staticmethod
    def create_event(
        event_type: EventType,
        data: Dict[str, Any],
        source: str,
        correlation_id: Optional[str] = None
    ) -> Event:
        """Factory pour créer un événement"""
        return Event(
            id=str(uuid.uuid4()),
            type=event_type,
            data=data,
            timestamp=datetime.now(),
            source=source,
            correlation_id=correlation_id,
            version="1.0"
        )
    
    # ============================================
    # ÉVÉNEMENTS PRÉDÉFINIS
    # ============================================
    
    def prediction_created(self, prediction_data: Dict[str, Any], source: str) -> Event:
        """Crée et émet un événement de prédiction créée"""
        event = self.create_event(EventType.PREDICTION_CREATED, prediction_data, source)
        self.emit(event)
        return event
    
    def analytics_requested(self, params: Dict[str, Any], source: str) -> Event:
        """Crée et émet un événement de demande analytics"""
        event = self.create_event(EventType.ANALYTICS_REQUESTED, params, source)
        self.emit(event)
        return event
    
    def report_generated(self, report_data: Dict[str, Any], source: str) -> Event:
        """Crée et émet un événement de rapport généré"""
        event = self.create_event(EventType.REPORT_GENERATED, report_data, source)
        self.emit(event)
        return event
    
    def alert_triggered(self, alert_data: Dict[str, Any], source: str) -> Event:
        """Crée et émet un événement d'alerte"""
        event = self.create_event(EventType.ALERT_TRIGGERED, alert_data, source)
        self.emit(event)
        return event


# ============================================
# EXEMPLE D'UTILISATION
# ============================================

if __name__ == "__main__":
    from producer import MessageProducer
    
    producer = MessageProducer()
    event_bus = EventBus(producer)
    
    # S'abonner aux événements
    def on_prediction(data):
        print(f"📊 Nouvelle prédiction reçue: {data}")
    
    event_bus.on(EventType.PREDICTION_CREATED, on_prediction)
    
    # Créer et émettre un événement
    event_bus.prediction_created(
        {"region": "Alaotra Mangoro", "culture": "Riz", "rendement": 22.5},
        "test-service"
    )
    
    producer.close()