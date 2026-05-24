# orchestration/api.py
# API pour démarrer les workflows

from fastapi import FastAPI, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from temporalio.client import Client
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime

from workflows import (
    PredictionWorkflowInput,
    AgriculturePredictionWorkflow,
    BatchPredictionWorkflow
)

app = FastAPI(title="Orchestration API", version="1.0")

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# =========================================================
# MODÈLES
# =========================================================

class PredictionRequest(BaseModel):
    region: str
    culture: str
    season: str = Field(..., pattern="^(Pluvieuse|Sèche|Froide)$")
    surface_ha: float = Field(..., gt=0, le=1000)
    user_id: Optional[str] = None

class BatchPredictionRequest(BaseModel):
    predictions: List[PredictionRequest]

class WorkflowResponse(BaseModel):
    workflow_id: str
    status: str
    message: str
    timestamp: str

# =========================================================
# TEMPORAL CLIENT
# =========================================================

temporal_client = None

@app.on_event("startup")
async def startup():
    global temporal_client
    try:
        temporal_client = await Client.connect("localhost:7233")
        print("✅ Temporal Client connecté")
    except Exception as e:
        print(f"❌ Erreur connexion Temporal: {e}")

# =========================================================
# ENDPOINTS
# =========================================================

@app.get("/health")
async def health():
    return {
        "status": "healthy",
        "temporal_connected": temporal_client is not None,
        "timestamp": datetime.now().isoformat()
    }

@app.post("/workflow/predict", response_model=WorkflowResponse)
async def start_prediction_workflow(request: PredictionRequest):
    """Démarre un workflow de prédiction"""
    
    if not temporal_client:
        raise HTTPException(503, "Temporal client non disponible")
    
    workflow_id = f"prediction-{request.region}-{request.culture}-{uuid.uuid4().hex[:8]}"
    
    workflow_input = PredictionWorkflowInput(
        region=request.region,
        culture=request.culture,
        season=request.season,
        surface_ha=request.surface_ha,
        user_id=request.user_id,
        request_id=workflow_id
    )
    
    try:
        handle = await temporal_client.start_workflow(
            AgriculturePredictionWorkflow.run,
            workflow_input,
            id=workflow_id,
            task_queue="agriculture-task-queue"
        )
        
        # Ne pas attendre le résultat pour la réponse
        # Le résultat peut être récupéré via /workflow/status/{workflow_id}
        
        return WorkflowResponse(
            workflow_id=workflow_id,
            status="started",
            message="Workflow démarré avec succès",
            timestamp=datetime.now().isoformat()
        )
        
    except Exception as e:
        raise HTTPException(500, f"Erreur démarrage workflow: {str(e)}")

@app.post("/workflow/predict/sync")
async def start_prediction_workflow_sync(request: PredictionRequest):
    """Démarre un workflow et attend le résultat"""
    
    if not temporal_client:
        raise HTTPException(503, "Temporal client non disponible")
    
    workflow_id = f"prediction-{request.region}-{request.culture}-{uuid.uuid4().hex[:8]}"
    
    workflow_input = PredictionWorkflowInput(
        region=request.region,
        culture=request.culture,
        season=request.season,
        surface_ha=request.surface_ha,
        user_id=request.user_id,
        request_id=workflow_id
    )
    
    try:
        handle = await temporal_client.start_workflow(
            AgriculturePredictionWorkflow.run,
            workflow_input,
            id=workflow_id,
            task_queue="agriculture-task-queue"
        )
        
        # Attendre le résultat
        result = await handle.result()
        
        return {
            "workflow_id": workflow_id,
            "status": "completed",
            "result": result,
            "timestamp": datetime.now().isoformat()
        }
        
    except Exception as e:
        raise HTTPException(500, f"Erreur workflow: {str(e)}")

@app.post("/workflow/batch")
async def start_batch_workflow(request: BatchPredictionRequest):
    """Démarre un workflow batch"""
    
    if not temporal_client:
        raise HTTPException(503, "Temporal client non disponible")
    
    workflow_inputs = [
        PredictionWorkflowInput(
            region=p.region,
            culture=p.culture,
            season=p.season,
            surface_ha=p.surface_ha,
            user_id=p.user_id
        )
        for p in request.predictions
    ]
    
    workflow_id = f"batch-{uuid.uuid4().hex[:8]}"
    
    try:
        handle = await temporal_client.start_workflow(
            BatchPredictionWorkflow.run,
            workflow_inputs,
            id=workflow_id,
            task_queue="agriculture-task-queue"
        )
        
        return WorkflowResponse(
            workflow_id=workflow_id,
            status="started",
            message=f"Batch workflow démarré avec {len(request.predictions)} prédictions",
            timestamp=datetime.now().isoformat()
        )
        
    except Exception as e:
        raise HTTPException(500, f"Erreur batch: {str(e)}")

@app.get("/workflow/status/{workflow_id}")
async def get_workflow_status(workflow_id: str):
    """Récupère le statut d'un workflow"""
    
    if not temporal_client:
        raise HTTPException(503, "Temporal client non disponible")
    
    try:
        handle = temporal_client.get_workflow_handle(workflow_id)
        description = await handle.describe()
        
        return {
            "workflow_id": workflow_id,
            "status": description.status.name,
            "start_time": description.start_time.isoformat() if description.start_time else None,
            "close_time": description.close_time.isoformat() if description.close_time else None,
            "running": description.status.name == "RUNNING",
            "completed": description.status.name == "COMPLETED",
            "failed": description.status.name == "FAILED"
        }
        
    except Exception as e:
        raise HTTPException(404, f"Workflow non trouvé: {str(e)}")

@app.get("/workflow/result/{workflow_id}")
async def get_workflow_result(workflow_id: str):
    """Récupère le résultat d'un workflow terminé"""
    
    if not temporal_client:
        raise HTTPException(503, "Temporal client non disponible")
    
    try:
        handle = temporal_client.get_workflow_handle(workflow_id)
        result = await handle.result()
        
        return {
            "workflow_id": workflow_id,
            "result": result,
            "timestamp": datetime.now().isoformat()
        }
        
    except Exception as e:
        raise HTTPException(404, f"Résultat non disponible: {str(e)}")

@app.get("/workflow/list")
async def list_workflows(limit: int = 50):
    """Liste les workflows récents"""
    
    # Note: Cette fonctionnalité nécessite Temporal Visibility
    # Pour l'instant, retourne un message
    return {
        "message": "Cette fonctionnalité sera disponible prochainement",
        "suggestion": "Utilisez l'UI Temporal sur http://localhost:8233"
    }