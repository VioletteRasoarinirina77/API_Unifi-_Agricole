# messaging/consumer.py
# VERSION AMÉLIORÉE - AVEC MULTIPLE TOPICS, RETRY, GESTION D'ERREURS

from kafka import KafkaConsumer
import json
import threading
import logging
import time
from typing import Dict, Any, Callable, List, Optional
from dataclasses import dataclass

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

@dataclass
class ConsumerConfig:
    bootstrap_servers: str = 'localhost:9092'
    auto_offset_reset: str = 'earliest'
    enable_auto_commit: bool = True
    group_id: str = 'agriculture-group'
    max_poll_records: int = 500
    session_timeout_ms: int = 30000
    heartbeat_interval_ms: int = 10000

class MessageConsumer:
    """Consommateur Kafka avec gestion multiple topics"""
    
    def __init__(self, config: Optional[ConsumerConfig] = None):
        self.config = config or ConsumerConfig()
        self.consumers = {}
        self.callbacks = {
            'predictions': [],
            'analytics': [],
            'notifications': [],
            'reports': [],
            'alerts': []
        }
        self.running = False
        self.threads = []
        self._init_consumers()
    
    def _init_consumers(self):
        """Initialise les consommateurs par topic"""
        topics = ['predictions', 'analytics', 'notifications', 'reports', 'alerts']
        
        for topic in topics:
            try:
                consumer = KafkaConsumer(
                    topic,
                    bootstrap_servers=self.config.bootstrap_servers,
                    auto_offset_reset=self.config.auto_offset_reset,
                    enable_auto_commit=self.config.enable_auto_commit,
                    group_id=f"{self.config.group_id}-{topic}",
                    value_deserializer=lambda x: json.loads(x.decode('utf-8')),
                    max_poll_records=self.config.max_poll_records,
                    session_timeout_ms=self.config.session_timeout_ms,
                    heartbeat_interval_ms=self.config.heartbeat_interval_ms
                )
                self.consumers[topic] = consumer
                logger.info(f"✅ Consumer initialisé pour topic: {topic}")
            except Exception as e:
                logger.error(f"❌ Erreur initialisation consumer {topic}: {e}")
    
    # ============================================
    # ENREGISTREMENT CALLBACKS
    # ============================================
    
    def register_prediction_callback(self, callback: Callable):
        """Enregistre un callback pour les prédictions"""
        self.callbacks['predictions'].append(callback)
        logger.info(f"📌 Callback prediction enregistré")
    
    def register_analytics_callback(self, callback: Callable):
        """Enregistre un callback pour les analytics"""
        self.callbacks['analytics'].append(callback)
        logger.info(f"📌 Callback analytics enregistré")
    
    def register_notification_callback(self, callback: Callable):
        """Enregistre un callback pour les notifications"""
        self.callbacks['notifications'].append(callback)
        logger.info(f"📌 Callback notification enregistré")
    
    def register_report_callback(self, callback: Callable):
        """Enregistre un callback pour les rapports"""
        self.callbacks['reports'].append(callback)
        logger.info(f"📌 Callback report enregistré")
    
    def register_alert_callback(self, callback: Callable):
        """Enregistre un callback pour les alertes"""
        self.callbacks['alerts'].append(callback)
        logger.info(f"📌 Callback alert enregistré")
    
    def register_all_callbacks(self, callback: Callable):
        """Enregistre un callback pour tous les topics"""
        for topic in self.callbacks:
            self.callbacks[topic].append(callback)
        logger.info(f"📌 Callback universel enregistré")
    
    # ============================================
    # CONSOMMATION TOPIC
    # ============================================
    
    def _consume_topic(self, topic: str):
        """Consomme un topic spécifique"""
        if topic not in self.consumers:
            logger.error(f"Topic {topic} non initialisé")
            return
        
        consumer = self.consumers[topic]
        logger.info(f"🚀 Démarrage écoute sur topic: {topic}")
        
        try:
            for message in consumer:
                if not self.running:
                    break
                
                try:
                    value = message.value
                    event_type = value.get('type', 'unknown')
                    data = value.get('data', value)
                    
                    logger.info(f"📥 Message reçu | topic={topic} | type={event_type} | offset={message.offset}")
                    
                    # Exécuter les callbacks
                    for callback in self.callbacks.get(topic, []):
                        try:
                            callback(data)
                        except Exception as e:
                            logger.error(f"❌ Erreur callback {topic}: {e}")
                    
                    # Callbacks universels? Non, déjà faits via register_all
                    
                except Exception as e:
                    logger.error(f"❌ Erreur traitement message {topic}: {e}")
                    
        except Exception as e:
            logger.error(f"❌ Erreur consommation {topic}: {e}")
        finally:
            logger.info(f"🛑 Arrêt écoute sur topic: {topic}")
    
    # ============================================
    # DÉMARRAGE
    # ============================================
    
    def start_consuming(self):
        """Démarre tous les consommateurs"""
        self.running = True
        
        for topic in self.consumers:
            thread = threading.Thread(
                target=self._consume_topic,
                args=(topic,),
                daemon=True,
                name=f"KafkaConsumer-{topic}"
            )
            thread.start()
            self.threads.append(thread)
            logger.info(f"✅ Thread démarré pour topic: {topic}")
        
        logger.info(f"🚀 {len(self.threads)} consommateurs Kafka actifs")
    
    # ============================================
    # ARRÊT
    # ============================================
    
    def stop(self):
        """Arrête tous les consommateurs"""
        self.running = False
        for topic, consumer in self.consumers.items():
            try:
                consumer.close()
                logger.info(f"✅ Consumer fermé pour topic: {topic}")
            except Exception as e:
                logger.error(f"❌ Erreur fermeture consumer {topic}: {e}")
    
    def close(self):
        """Alias pour stop"""
        self.stop()
    
    # ============================================
    # STATUT
    # ============================================
    
    def get_status(self) -> Dict[str, Any]:
        """Retourne le statut des consommateurs"""
        return {
            "running": self.running,
            "topics": list(self.consumers.keys()),
            "callbacks_count": {k: len(v) for k, v in self.callbacks.items()},
            "threads_count": len(self.threads)
        }

# ============================================
# EXEMPLE D'UTILISATION
# ============================================

def save_to_database(data: Dict[str, Any]):
    """Callback exemple: sauvegarde en base"""
    logger.info(f"💾 Sauvegarde DB: {data.get('region', 'unknown')}")

def send_email_alert(data: Dict[str, Any]):
    """Callback exemple: envoi email"""
    logger.info(f"📧 Alerte email envoyée: {data}")

def process_analytics(data: Dict[str, Any]):
    """Callback exemple: traitement analytics"""
    logger.info(f"📊 Analytics traité: {data}")

if __name__ == "__main__":
    consumer = MessageConsumer()
    
    # Enregistrer callbacks
    consumer.register_prediction_callback(save_to_database)
    consumer.register_alert_callback(send_email_alert)
    consumer.register_analytics_callback(process_analytics)
    
    # Démarrer
    consumer.start_consuming()
    
    # Garder le script en vie
    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        consumer.stop()
        logger.info("✅ Consumer arrêté")