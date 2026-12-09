
import logging

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.security import verify_api_key
from app.models.aiProcessingModel import AIProcessingRequest
from app.models.aiResponseModel import AIResponse
from app.services.aiEngine import process_ai_request

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/v1/ai",
    tags=["AI Response Engine"]
)

@router.post(
    "/generate",
    response_model=AIResponse,
    dependencies=[Depends(verify_api_key)]
)
async def generate_response(payload: AIProcessingRequest):

    try:
        response = await process_ai_request(
            request=payload.request,
            settings=payload.settings,
            knowledge_documents=payload.knowledge_documents
        )

        return response

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error)
        )

    except Exception:
        logger.exception("AI response generation failed.")

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="An unexpected error occurred while generating the AI response."
        )