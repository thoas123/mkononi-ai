
from pydantic import BaseModel, Field, ConfigDict


class AIResponse(BaseModel):
    model_config = ConfigDict(
        str_strip_whitespace=True,
        extra="forbid"
    )

    success: bool = True

    business_id: int = Field(gt=0)

    conversation_id: int = Field(gt=0)

    response: str = Field(
        min_length=1,
        max_length=10000
    )

    confidence_score: float = Field(
        ge=0.0,
        le=1.0
    )

    language: str = Field(
        default="en",
        max_length=50
    )

    requires_human: bool = False

    fallback_used: bool = False

    message: str = "AI response generated successfully."
