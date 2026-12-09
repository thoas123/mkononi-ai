
from pydantic import BaseModel, Field, ConfigDict


class AIRequest(BaseModel):
    """
    Represents an incoming request to the Mkononi AI Response Engine.
    """

    model_config = ConfigDict(
        str_strip_whitespace=True,
        extra="forbid"
    )

    business_id: int = Field(
        gt=0,
        description="ID of the business receiving the message"
    )

    conversation_id: int = Field(
        gt=0,
        description="ID of the customer conversation"
    )

    customer_id: int = Field(
        gt=0,
        description="ID of the customer sending the message"
    )

    message: str = Field(
        min_length=1,
        max_length=10000,
        description="Customer message requiring an AI response"
    )

    message_type: str = Field(
        default="text",
        description="Type of incoming customer message"
    )

    language: str | None = Field(
        default=None,
        max_length=50,
        description="Preferred response language"
    )
