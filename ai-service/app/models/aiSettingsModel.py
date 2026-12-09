
from pydantic import BaseModel, Field, ConfigDict


class AISettings(BaseModel):
    """
    Business-specific configuration for the Mkononi AI engine.
    """

    model_config = ConfigDict(
        str_strip_whitespace=True,
        extra="forbid"
    )

    assistant_name: str = Field(
        default="AI Assistant",
        min_length=1,
        max_length=100
    )

    system_prompt: str = Field(
        default="You are a helpful business assistant.",
        max_length=10000
    )

    welcome_message: str = Field(
        default="Hello! How can I help you today?",
        max_length=2000
    )

    fallback_message: str = Field(
        default="I'm sorry, I couldn't find a reliable answer. Let me connect you with a team member.",
        max_length=2000
    )

    language: str = Field(
        default="en",
        max_length=50
    )

    temperature: float = Field(
        default=0.7,
        ge=0.0,
        le=2.0
    )

    confidence_threshold: float = Field(
        default=0.7,
        ge=0.0,
        le=1.0
    )

    is_enabled: bool = True

    human_handover_enabled: bool = True
