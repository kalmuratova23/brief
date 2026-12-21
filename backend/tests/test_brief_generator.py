import json
from datetime import date
from types import SimpleNamespace

import anthropic
import httpx
import pytest
from pydantic import SecretStr

from app.config import Settings
from app.models import Campaign
from app.schemas.brief import BriefContent
from app.services import brief_generator
from app.services.brief_generator import (
    BriefGenerationError,
    BriefGenerationNotConfigured,
    generate_brief,
)

BRIEF_CONTENT = {
    "campaign_summary": "Introduce the air conditioner to homeowners.",
    "audience_insight": "Comfort is a useful campaign hypothesis.",
    "key_message": "Make home more comfortable.",
    "creative_concept": "A calmer summer at home.",
    "creative_direction": "Use clear, product-focused lifestyle creative.",
    "tone_of_voice": ["Reassuring"],
    "channel_activations": [
        {
            "channel": "Kaspi.kz",
            "idea": "Use a clear product page story.",
            "format": "Product listing",
        }
    ],
    "call_to_action": "Explore the product.",
    "success_metrics": ["Online sales"],
    "mandatories": ["Confirm available product features."],
}


def make_campaign() -> Campaign:
    return Campaign(
        name="Summer comfort",
        product="Air conditioner",
        category="RAC",
        objective="Grow online sales.",
        audience="Homeowners in Kazakhstan.",
        channels=["Kaspi.kz"],
        budget_kzt=1000000,
        start_date=date(2026, 6, 1),
        end_date=date(2026, 7, 1),
        kpis=["Online sales"],
        notes=None,
        created_by=1,
    )


def configure_settings(monkeypatch, api_key: str | None = "test-api-key") -> None:
    settings = Settings(
        secret_key="test-secret-key-with-at-least-32-characters",
        anthropic_api_key=SecretStr(api_key) if api_key else None,
        anthropic_model="test-model",
    )
    monkeypatch.setattr(brief_generator, "get_settings", lambda: settings)


def test_generate_brief_retries_transient_timeout_once(monkeypatch):
    configure_settings(monkeypatch)
    calls = 0

    class Messages:
        def create(self, **kwargs):
            nonlocal calls
            calls += 1
            if calls == 1:
                raise anthropic.APITimeoutError(
                    request=httpx.Request("POST", "https://api.anthropic.com")
                )
            return SimpleNamespace(
                content=[
                    SimpleNamespace(
                        type="text",
                        text=json.dumps(BRIEF_CONTENT),
                    )
                ],
                model="test-model",
            )

    monkeypatch.setattr(
        brief_generator,
        "_create_client",
        lambda api_key: SimpleNamespace(messages=Messages()),
    )

    result = generate_brief(make_campaign())

    assert calls == 2
    assert result.content.key_message == BRIEF_CONTENT["key_message"]
    assert result.model == "test-model"


def test_anthropic_client_has_timeout_without_sdk_retries(monkeypatch):
    options = {}

    class FakeAnthropicClient:
        def __init__(self, **kwargs):
            options.update(kwargs)

    monkeypatch.setattr(
        brief_generator.anthropic,
        "Anthropic",
        FakeAnthropicClient,
    )

    brief_generator._create_client("test-api-key")

    assert options == {
        "api_key": "test-api-key",
        "timeout": 30.0,
        "max_retries": 0,
    }


def test_generate_brief_stops_after_one_invalid_output_retry(monkeypatch):
    configure_settings(monkeypatch)
    calls = 0

    class Messages:
        def create(self, **kwargs):
            nonlocal calls
            calls += 1
            return SimpleNamespace(
                content=[SimpleNamespace(type="text", text="not valid JSON")],
                model="test-model",
            )

    monkeypatch.setattr(
        brief_generator,
        "_create_client",
        lambda api_key: SimpleNamespace(messages=Messages()),
    )

    with pytest.raises(BriefGenerationError):
        generate_brief(make_campaign())

    assert calls == 2


def test_generate_brief_retries_when_channel_activation_does_not_match(monkeypatch):
    configure_settings(monkeypatch)
    calls = 0
    invalid_content = {
        **BRIEF_CONTENT,
        "channel_activations": [
            {
                **BRIEF_CONTENT["channel_activations"][0],
                "channel": "Instagram",
            }
        ],
    }

    class Messages:
        def create(self, **kwargs):
            nonlocal calls
            calls += 1
            result = invalid_content if calls == 1 else BRIEF_CONTENT
            return SimpleNamespace(
                content=[SimpleNamespace(type="text", text=json.dumps(result))],
                model="test-model",
            )

    monkeypatch.setattr(
        brief_generator,
        "_create_client",
        lambda api_key: SimpleNamespace(messages=Messages()),
    )

    result = generate_brief(make_campaign())

    assert calls == 2
    assert result.content.channel_activations[0].channel == "Kaspi.kz"


def test_generate_brief_requires_an_api_key(monkeypatch):
    configure_settings(monkeypatch, api_key=None)

    with pytest.raises(BriefGenerationNotConfigured):
        generate_brief(make_campaign())


def test_brief_content_rejects_unknown_fields():
    invalid_content = {**BRIEF_CONTENT, "unvalidated": "must not pass"}

    with pytest.raises(ValueError):
        BriefContent.model_validate(invalid_content)


def test_brief_content_rejects_duplicate_channel_activations():
    duplicate_channel = {
        **BRIEF_CONTENT,
        "channel_activations": [
            *BRIEF_CONTENT["channel_activations"],
            BRIEF_CONTENT["channel_activations"][0],
        ],
    }

    with pytest.raises(ValueError):
        BriefContent.model_validate(duplicate_channel)
