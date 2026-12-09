
def evaluate_confidence(
    confidence_score: float,
    confidence_threshold: float
) -> bool:
    """
    Check whether an AI response meets the required
    confidence threshold.
    """

    if not 0.0 <= confidence_score <= 1.0:
        raise ValueError(
            "Confidence score must be between 0.0 and 1.0."
        )

    if not 0.0 <= confidence_threshold <= 1.0:
        raise ValueError(
            "Confidence threshold must be between 0.0 and 1.0."
        )

    return confidence_score >= confidence_threshold
