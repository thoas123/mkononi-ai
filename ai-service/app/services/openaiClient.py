
from openai import AsyncOpenAI

from app.core.config import settings


_openai_client: AsyncOpenAI | None = None


def get_openai_client() -> AsyncOpenAI:
    """
    Return a reusable asynchronous OpenAI client.
    """

    global _openai_client

    if not settings.OPENAI_API_KEY or not settings.OPENAI_API_KEY.strip():
        raise RuntimeError(
            "OpenAI API key is not configured."
        )

    if _openai_client is None:
        _openai_client = AsyncOpenAI(
            api_key=settings.OPENAI_API_KEY
        )

    return _openai_client
