
from openai import (
    APIConnectionError,
    APIError,
    AuthenticationError,
    BadRequestError,
    RateLimitError,
)


def classify_ai_error(error: Exception) -> dict:
    """
    Classify AI provider errors into safe application messages.
    """

    if isinstance(error, AuthenticationError):
        return {
            "error_type": "authentication_error",
            "message": "AI provider authentication failed.",
            "retryable": False
        }

    if isinstance(error, RateLimitError):
        return {
            "error_type": "rate_limit_error",
            "message": "AI provider rate limit reached. Try again later.",
            "retryable": True
        }

    if isinstance(error, APIConnectionError):
        return {
            "error_type": "connection_error",
            "message": "Unable to connect to the AI provider.",
            "retryable": True
        }

    if isinstance(error, BadRequestError):
        return {
            "error_type": "request_error",
            "message": "The AI provider rejected the request.",
            "retryable": False
        }

    if isinstance(error, APIError):
        return {
            "error_type": "provider_error",
            "message": "The AI provider encountered an error.",
            "retryable": True
        }

    return {
        "error_type": "unknown_error",
        "message": "An unexpected AI processing error occurred.",
        "retryable": False
    }
