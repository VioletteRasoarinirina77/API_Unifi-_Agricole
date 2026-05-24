# orchestration/workflows.py
# VERSION COMPLÈTE - WORKFLOW PRINCIPAL

from temporalio import workflow
from datetime import timedelta
from dataclasses import dataclass
from typing import Dict, Any, Optional, List

with workflow.unsafe.imports_passed_through():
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


@dataclass
class PredictionWorkflowInput:
    """Input du workflow de prédiction"""
    region: str
    culture: str
    season: str
    surface_ha: float
    user_id: Optional[str] = None
    request_id: Optional[str] = None


@dataclass
class PredictionWorkflowOutput:
    """Output du workflow de prédiction"""
    success: bool
    prediction: Optional[Dict[str, Any]]
    recommendations: Optional[Dict[str, Any]]
    statistics: Optional[Dict[str, Any]]
    error: Optional[str]
    steps_completed: List[str]
    execution_time_ms: int


@workflow.defn
class AgriculturePredictionWorkflow:
    """Workflow principal orchestrant les 4 microservices"""
    
    @workflow.run
    async def run(self, input: PredictionWorkflowInput) -> PredictionWorkflowOutput:
        import time
        start_time = time.time()
        steps_completed = []
        
        workflow.logger.info(f"🚀 Démarrage workflow pour {input.region}/{input.culture}")
        
        # ============================================
        # ÉTAPE 1: Valider la région
        # ============================================
        workflow.logger.info(f"📍 Étape 1: Validation région {input.region}")
        
        region_valid = await workflow.execute_activity(
            validate_region,
            input.region,
            start_to_close_timeout=timedelta(seconds=10),
            retry_policy={"maximum_attempts": 3}
        )
        
        if not region_valid:
            return PredictionWorkflowOutput(
                success=False,
                prediction=None,
                recommendations=None,
                statistics=None,
                error=f"Région '{input.region}' non trouvée",
                steps_completed=steps_completed,
                execution_time_ms=int((time.time() - start_time) * 1000)
            )
        steps_completed.append("region_validation")
        
        # ============================================
        # ÉTAPE 2: Obtenir les données climatiques
        # ============================================
        workflow.logger.info(f"🌤️ Étape 2: Récupération climat pour {input.region}")
        
        climate = await workflow.execute_activity(
            get_climate_data,
            input.region,
            input.season,
            start_to_close_timeout=timedelta(seconds=10)
        )
        steps_completed.append("climate_data")
        
        # ============================================
        # ÉTAPE 3: Faire la prédiction
        # ============================================
        workflow.logger.info(f"🔮 Étape 3: Prédiction pour {input.culture}")
        
        prediction = await workflow.execute_activity(
            make_prediction,
            args=[input.region, input.culture, input.season, input.surface_ha],
            start_to_close_timeout=timedelta(seconds=30),
            retry_policy={"maximum_attempts": 2}
        )
        
        if prediction.get("error"):
            return PredictionWorkflowOutput(
                success=False,
                prediction=None,
                recommendations=None,
                statistics=None,
                error=prediction.get("error"),
                steps_completed=steps_completed,
                execution_time_ms=int((time.time() - start_time) * 1000)
            )
        steps_completed.append("prediction")
        
        # ============================================
        # ÉTAPE 4: Enrichir la prédiction
        # ============================================
        workflow.logger.info(f"✨ Étape 4: Enrichissement prédiction")
        
        enriched_prediction = await workflow.execute_activity(
            enrich_prediction,
            prediction,
            climate,
            start_to_close_timeout=timedelta(seconds=10)
        )
        steps_completed.append("enrichment")
        
        # ============================================
        # ÉTAPE 5: Obtenir les recommandations
        # ============================================
        workflow.logger.info(f"🎯 Étape 5: Recommandations")
        
        recommendations = await workflow.execute_activity(
            get_recommendations,
            input.region,
            input.season,
            5,
            start_to_close_timeout=timedelta(seconds=20)
        )
        steps_completed.append("recommendations")
        
        # ============================================
        # ÉTAPE 6: Envoyer à Analytics
        # ============================================
        workflow.logger.info(f"📊 Étape 6: Log Analytics")
        
        await workflow.execute_activity(
            log_to_analytics,
            enriched_prediction,
            start_to_close_timeout=timedelta(seconds=10)
        )
        steps_completed.append("analytics")
        
        # ============================================
        # ÉTAPE 7: Publier dans Kafka
        # ============================================
        workflow.logger.info(f"📤 Étape 7: Publication Kafka")
        
        await workflow.execute_activity(
            publish_prediction_to_kafka,
            enriched_prediction,
            start_to_close_timeout=timedelta(seconds=10)
        )
        steps_completed.append("kafka")
        
        # ============================================
        # ÉTAPE 8: Envoyer notification (optionnel)
        # ============================================
        workflow.logger.info(f"🔔 Étape 8: Notification")
        
        await workflow.execute_activity(
            send_notification,
            {"message": f"Prédiction terminée pour {input.region}", "type": "prediction_completed"},
            start_to_close_timeout=timedelta(seconds=10)
        )
        steps_completed.append("notification")
        
        # ============================================
        # ÉTAPE 9: Statistiques (optionnel)
        # ============================================
        workflow.logger.info(f"📈 Étape 9: Statistiques")
        
        statistics = await workflow.execute_activity(
            get_statistics,
            start_to_close_timeout=timedelta(seconds=15)
        )
        steps_completed.append("statistics")
        
        execution_time = int((time.time() - start_time) * 1000)
        workflow.logger.info(f"✅ Workflow terminé en {execution_time}ms")
        
        return PredictionWorkflowOutput(
            success=True,
            prediction=enriched_prediction,
            recommendations=recommendations,
            statistics=statistics,
            error=None,
            steps_completed=steps_completed,
            execution_time_ms=execution_time
        )


@workflow.defn
class BatchPredictionWorkflow:
    """Workflow pour prédictions par lot"""
    
    @workflow.run
    async def run(self, requests: List[PredictionWorkflowInput]) -> List[PredictionWorkflowOutput]:
        workflow.logger.info(f"🚀 Démarrage batch avec {len(requests)} prédictions")
        
        results = []
        
        for req in requests:
            try:
                # Démarrer workflow enfant
                child_handle = await workflow.start_child_workflow(
                    AgriculturePredictionWorkflow.run,
                    req,
                    id=f"child-batch-{req.region}-{req.culture}",
                    task_queue="agriculture-task-queue"
                )
                result = await child_handle.result()
                results.append(result)
            except Exception as e:
                workflow.logger.error(f"Erreur batch pour {req.region}: {e}")
                results.append(PredictionWorkflowOutput(
                    success=False,
                    prediction=None,
                    recommendations=None,
                    statistics=None,
                    error=str(e),
                    steps_completed=[],
                    execution_time_ms=0
                ))
        
        workflow.logger.info(f"✅ Batch terminé: {len([r for r in results if r.success])}/{len(requests)} succès")
        return results