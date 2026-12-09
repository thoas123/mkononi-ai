
from app.models.aiSettingsModel import AISettings
from app.models.aiResponseModel import AIResponse


def generate_fallback_response(
    business_id: int,
    conversation_id: int,
    settings: AISettings,
    language: str | None = None
) -> AIResponse:
    """
    Generate a fallback response when the AI cannot
    confidently answer a customer.
    """

    return AIResponse(
        success=True,
        business_id=business_id,
        conversation_id=conversation_id,
        response=settings.fallback_message,
        confidence_score=0.0,
        language=language or settings.language,
        requires_human=settings.human_handover_enabled,
        fallback_used=True,
        message="Fallback response generated."
    )
