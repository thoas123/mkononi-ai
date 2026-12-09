
import json

from app.core.config import settings as app_settings
from app.models.aiRequestModel import AIRequest
from app.models.aiResponseModel import AIResponse
from app.models.aiSettingsModel import AISettings

from app.services.openaiClient import get_openai_client
from app.services.promptBuilder import build_ai_prompt


async def generate_ai_response(
    request: AIRequest,
    settings: AISettings,
    knowledge_context: str = ""
) -> AIResponse:
    """
    Generate a customer response using the OpenAI Responses API.
    """

    if not settings.is_enabled:
        raise RuntimeError("AI assistant is disabled.")

    client = get_openai_client()

    messages = build_ai_prompt(
        settings=settings,
        customer_message=request.message,
        knowledge_context=knowledge_context
    )

    messages[0]["content"] += (
        "\n\nReturn a JSON object containing exactly these fields:"
        "\nresponse: the answer to the customer."
        "\nconfidence_score: your estimated confidence from 0.0 to 1.0."
        "\nlanguage: the language used in your answer."
        "\nrequires_human: true if a human should handle the request, otherwise false."
        "\nBe conservative with confidence scores. Do not claim certainty "
        "when the supplied business information is insufficient."
    )

    result = await client.responses.create(
        model=app_settings.OPENAI_MODEL,
        input=messages,
        max_output_tokens=1000,
        text={
            "format": {
                "type": "json_schema",
                "name": "customer_ai_response",
                "strict": True,
                "schema": {
                    "type": "object",
                    "properties": {
                        "response": {"type": "string"},
                        "confidence_score": {
                            "type": "number",
                            "minimum": 0,
                            "maximum": 1
                        },
                        "language": {"type": "string"},
                        "requires_human": {"type": "boolean"}
                    },
                    "required": [
                        "response",
                        "confidence_score",
                        "language",
                        "requires_human"
                    ],
                    "additionalProperties": False
                }
            }
        }
    )

    output_text = result.output_text

    if not output_text:
        raise RuntimeError("OpenAI returned an empty response.")

    try:
        generated_data = json.loads(output_text)
    except json.JSONDecodeError as error:
        raise RuntimeError(
            "OpenAI returned an invalid JSON response."
        ) from error

    return AIResponse(
        success=True,
        business_id=request.business_id,
        conversation_id=request.conversation_id,
        response=generated_data["response"],
        confidence_score=generated_data["confidence_score"],
        language=(
            generated_data["language"]
            or request.language
            or settings.language
        ),
        requires_human=generated_data["requires_human"],
        fallback_used=False,
        message="AI response generated successfully."
    )
