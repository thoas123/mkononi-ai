
from app.models.aiSettingsModel import AISettings


def should_handover_to_human(
    settings: AISettings,
    confidence_score: float,
    customer_requested_human: bool = False
) -> bool:
    """
    Determine whether a conversation requires human assistance.
    """

    if not settings.human_handover_enabled:
        return False

    if customer_requested_human:
        return True

    if confidence_score < settings.confidence_threshold:
        return True

    return False
