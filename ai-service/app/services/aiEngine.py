
import logging

from app.models.aiRequestModel import AIRequest
from app.models.aiResponseModel import AIResponse
from app.models.aiSettingsModel import AISettings

from app.services.knowledgeRetriever import retrieve_knowledge_context
from app.services.fallbackHandler import generate_fallback_response
from app.services.humanHandover import should_handover_to_human
from app.services.responseGenerator import generate_ai_response
from app.services.confidenceEvaluator import evaluate_confidence
from app.services.aiErrorHandler import classify_ai_error


logger = logging.getLogger(__name__)


async def process_ai_request(
    request: AIRequest,
    settings: AISettings,
    knowledge_documents: list[dict] | None = None
) -> AIResponse:
    """
    Coordinate the complete AI response processing workflow.
    """

    # Check whether the business has enabled its AI assistant.
    if not settings.is_enabled:
        return generate_fallback_response(
            business_id=request.business_id,
            conversation_id=request.conversation_id,
            settings=settings,
            language=request.language
        )

    # Retrieve relevant business knowledge.
    knowledge_context = retrieve_knowledge_context(
        knowledge_documents=knowledge_documents or [],
        customer_message=request.message
    )

    # Generate the AI response.
    try:
        ai_response = await generate_ai_response(
            request=request,
            settings=settings,
            knowledge_context=knowledge_context
        )

    except Exception as error:
        error_details = classify_ai_error(error)

        if error_details["error_type"] == "unknown_error":
            logger.exception("Unexpected AI processing error.")
            raise

        logger.error(
            "AI provider failure: %s",
            error_details["error_type"]
        )

        return generate_fallback_response(
            business_id=request.business_id,
            conversation_id=request.conversation_id,
            settings=settings,
            language=request.language
        )

    # Evaluate the response confidence.
    confidence_passed = evaluate_confidence(
        confidence_score=ai_response.confidence_score,
        confidence_threshold=settings.confidence_threshold
    )

    # Handle low-confidence responses.
    if not confidence_passed:
        logger.warning(
            "AI confidence below threshold. Confidence: %s, Threshold: %s",
            ai_response.confidence_score,
            settings.confidence_threshold
        )

        fallback_response = generate_fallback_response(
            business_id=request.business_id,
            conversation_id=request.conversation_id,
            settings=settings,
            language=request.language
        )

        # Determine whether the fallback requires human assistance.
        fallback_response.requires_human = should_handover_to_human(
            settings=settings,
            confidence_score=ai_response.confidence_score,
            customer_requested_human=ai_response.requires_human
        )

        return fallback_response

    # Determine whether human assistance is required.
    ai_response.requires_human = should_handover_to_human(
        settings=settings,
        confidence_score=ai_response.confidence_score,
        customer_requested_human=ai_response.requires_human
    )

    return ai_response
