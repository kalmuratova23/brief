import json
import time
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any

import anthropic
from pydantic import ValidationError

from app.config import get_settings
from app.models import Campaign
from app.schemas.brief import BriefContent

PROMPT_PATH = Path(__file__).parents[1] / "prompts" / "brief_system.md"
REQUEST_TIMEOUT_SECONDS = 30.0
MAX_ATTEMPTS = 2


class BriefGenerationError(Exception):
    """Raised when the AI provider cannot return a validated creative brief."""


class BriefGenerationNotConfigured(BriefGenerationError):
    """Raised when no Anthropic API key is configured."""


class InvalidBriefOutput(Exception):
    """Raised when the model output does not match the requested campaign."""


@dataclass(frozen=True)
class GeneratedBrief:
    content: BriefContent
    model: str
    generation_ms: int


@lru_cache
def _system_prompt() -> str:
    return PROMPT_PATH.read_text(encoding="utf-8")


def _create_client(api_key: str) -> anthropic.Anthropic:
    return anthropic.Anthropic(
        api_key=api_key,
        timeout=REQUEST_TIMEOUT_SECONDS,
        max_retries=0,
    )


def _campaign_context(campaign: Campaign) -> dict[str, Any]:
    return {
        "name": campaign.name,
        "product": campaign.product,
        "category": campaign.category,
        "objective": campaign.objective,
        "audience": campaign.audience,
        "channels": campaign.channels,
        "budget_kzt": campaign.budget_kzt,
        "start_date": campaign.start_date.isoformat(),
        "end_date": campaign.end_date.isoformat(),
        "kpis": campaign.kpis,
        "notes": campaign.notes,
    }


def _response_text(response: anthropic.types.Message) -> str:
    return "\n".join(
        block.text for block in response.content if block.type == "text"
    )


def _is_retryable_provider_error(error: anthropic.APIError) -> bool:
    if isinstance(error, anthropic.APIConnectionError):
        return True
    if isinstance(error, anthropic.APIStatusError):
        return error.status_code == 429 or error.status_code >= 500
    return False


def generate_brief(campaign: Campaign) -> GeneratedBrief:
    settings = get_settings()
    if settings.anthropic_api_key is None:
        raise BriefGenerationNotConfigured

    api_key = settings.anthropic_api_key.get_secret_value().strip()
    if not api_key:
        raise BriefGenerationNotConfigured

    client = _create_client(api_key)
    user_message = json.dumps(
        _campaign_context(campaign),
        ensure_ascii=False,
        separators=(",", ":"),
    )
    started_at = time.perf_counter()
    last_error: Exception | None = None

    for attempt in range(MAX_ATTEMPTS):
        try:
            response = client.messages.create(
                model=settings.anthropic_model,
                max_tokens=2400,
                system=_system_prompt(),
                messages=[{"role": "user", "content": user_message}],
            )
            content = BriefContent.model_validate(json.loads(_response_text(response)))
            requested_channels = set(campaign.channels)
            brief_channels = {
                activation.channel for activation in content.channel_activations
            }
            if brief_channels != requested_channels:
                raise InvalidBriefOutput
            generation_ms = round((time.perf_counter() - started_at) * 1000)
            return GeneratedBrief(
                content=content,
                model=response.model,
                generation_ms=generation_ms,
            )
        except (json.JSONDecodeError, ValidationError, InvalidBriefOutput) as error:
            last_error = error
        except anthropic.APIError as error:
            if not _is_retryable_provider_error(error):
                raise BriefGenerationError from error
            last_error = error

        if attempt + 1 == MAX_ATTEMPTS:
            break

    raise BriefGenerationError from last_error
