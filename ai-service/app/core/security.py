
import secrets

from fastapi import Header, HTTPException, status

from app.core.config import settings

async def verify_api_key(
    api_key: str | None = Header(
        default=None,
        alias="X-API-Key"
    )
):
    """
    Verify requests accessing the Mkononi AI service.
    """

    configured_api_key = settings.AI_SERVICE_API_KEY

    # Check whether the service API key is configured
    if not isinstance(configured_api_key, str) or not configured_api_key.strip():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="AI service API key is not configured."
        )

    # Check whether the request contains an API key
    if not isinstance(api_key, str) or not api_key.strip():
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="API key is required."
        )

    # Securely compare the supplied and configured keys
    if not secrets.compare_digest(
        api_key,
        configured_api_key
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid API key."
        )

    return True