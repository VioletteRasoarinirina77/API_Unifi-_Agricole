from temporalio.client import Client
from workflows import PredictionWorkflowInput

async def start_prediction_workflow(data):

    client = await Client.connect(
        "localhost:7233"
    )

    handle = await client.start_workflow(
        "AgriculturePredictionWorkflow",
        PredictionWorkflowInput(**data),
        id=f"prediction-{data['region']}",
        task_queue="agriculture-task-queue",
    )

    result = await handle.result()

    return result