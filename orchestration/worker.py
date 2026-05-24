# orchestration/worker.py
# WORKER TEMPORAL

import asyncio
import logging
from temporalio.client import Client
from temporalio.worker import Worker

from workflows import (
    AgriculturePredictionWorkflow,
    BatchPredictionWorkflow
)

from activities import (
    validate_region,
    get_climate_data,
    make_prediction,
    get_recommendations,
    log_to_analytics,
    get_statistics,
    publish_prediction_to_kafka,
    enrich_prediction,
    send_notification
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

async def main():
    logger.info("🚀 Démarrage du Worker Temporal")
    
    try:
        client = await Client.connect("localhost:7233")
        logger.info("✅ Connecté à Temporal")
        
        worker = Worker(
            client,
            task_queue="agriculture-task-queue",
            workflows=[
                AgriculturePredictionWorkflow,
                BatchPredictionWorkflow
            ],
            activities=[
                validate_region,
                get_climate_data,
                make_prediction,
                get_recommendations,
                log_to_analytics,
                get_statistics,
                publish_prediction_to_kafka,
                enrich_prediction,
                send_notification
            ],
            max_concurrent_activities=100,
            max_concurrent_workflow_tasks=50
        )
        
        logger.info("✅ Worker configuré - En attente de tâches...")
        await worker.run()
        
    except Exception as e:
        logger.error(f"❌ Erreur worker: {e}")
        raise

if __name__ == "__main__":
    asyncio.run(main())