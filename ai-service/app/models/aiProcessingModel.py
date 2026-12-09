
from pydantic import BaseModel, ConfigDict, Field

from app.models.aiRequestModel import AIRequest
from app.models.aiSettingsModel import AISettings


class AIProcessingRequest(BaseModel):
    model_config = ConfigDict(
        str_strip_whitespace=True,
        extra="forbid"
    )

    request: AIRequest

    settings: AISettings

    knowledge_documents: list[dict[str, str]] = Field(
        default_factory=list,
        description="Business knowledge documents supplied by the backend."
    )
