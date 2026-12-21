from datetime import date, timedelta

from sqlalchemy import select

from app.db import get_db
from app.main import app
from app.models import Campaign
from app.schemas.brief import BriefContent
from app.services.brief_generator import (
    BriefGenerationError,
    BriefGenerationNotConfigured,
    GeneratedBrief,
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

CAMPAIGN = {
    "name": "Summer comfort",
    "product": "Air conditioner",
    "category": "RAC",
    "objective": "Grow online sales.",
    "audience": "Homeowners in Kazakhstan.",
    "channels": ["Kaspi.kz"],
    "budget_kzt": 1_000_000,
    "start_date": str(date.today()),
    "end_date": str(date.today() + timedelta(days=30)),
    "kpis": ["Online sales"],
    "notes": None,
}


def login(client, email="specialist@demo.kz"):
    response = client.post(
        "/auth/login",
        json={"email": email, "password": "test-password"},
    )
    assert response.status_code == 200


def test_generate_read_and_edit_campaign_brief(client, monkeypatch):
    login(client)
    campaign_response = client.post("/campaigns", json=CAMPAIGN)
    assert campaign_response.status_code == 201
    campaign_id = campaign_response.json()["id"]

    def fake_generate_brief(campaign):
        assert campaign.id == campaign_id
        return GeneratedBrief(
            content=BriefContent.model_validate(BRIEF_CONTENT),
            model="test-model",
            generation_ms=125,
        )

    monkeypatch.setattr("app.routers.briefs.generate_brief", fake_generate_brief)

    generated = client.post(f"/campaigns/{campaign_id}/brief")
    assert generated.status_code == 200
    assert generated.json()["generated_by_ai"] is True
    assert generated.json()["model"] == "test-model"
    assert generated.json()["content_json"]["key_message"] == BRIEF_CONTENT["key_message"]

    retrieved = client.get(f"/campaigns/{campaign_id}/brief")
    assert retrieved.status_code == 200
    assert retrieved.json()["id"] == generated.json()["id"]

    updated_content = {**BRIEF_CONTENT, "key_message": "A more comfortable summer starts here."}
    updated = client.put(
        f"/campaigns/{campaign_id}/brief",
        json={"content_json": updated_content},
    )
    assert updated.status_code == 200
    assert updated.json()["content_json"]["key_message"] == updated_content["key_message"]


def test_head_can_view_but_not_generate_or_edit_briefs(client, monkeypatch):
    login(client)
    campaign_id = client.post("/campaigns", json=CAMPAIGN).json()["id"]
    monkeypatch.setattr(
        "app.routers.briefs.generate_brief",
        lambda campaign: GeneratedBrief(
            content=BriefContent.model_validate(BRIEF_CONTENT),
            model="test-model",
            generation_ms=100,
        ),
    )
    assert client.post(f"/campaigns/{campaign_id}/brief").status_code == 200

    client.post("/auth/logout")
    login(client, email="head@demo.kz")

    assert client.get(f"/campaigns/{campaign_id}/brief").status_code == 200
    assert client.post(f"/campaigns/{campaign_id}/brief").status_code == 403
    assert (
        client.put(
            f"/campaigns/{campaign_id}/brief",
            json={"content_json": BRIEF_CONTENT},
        ).status_code
        == 403
    )


def test_specialist_cannot_edit_or_regenerate_brief_after_submission(
        client, monkeypatch
):
        login(client)
        campaign_id = client.post("/campaigns", json=CAMPAIGN).json()["id"]
        monkeypatch.setattr(
            "app.routers.briefs.generate_brief",
            lambda campaign: GeneratedBrief(
                content=BriefContent.model_validate(BRIEF_CONTENT),
                model="test-model",
                generation_ms=100,
            ),
        )
        assert client.post(f"/campaigns/{campaign_id}/brief").status_code == 200

        session_generator = app.dependency_overrides[get_db]()
        session = next(session_generator)
        campaign = session.scalar(select(Campaign).where(Campaign.id == campaign_id))
        campaign.status = "on_review"
        session.commit()
        session_generator.close()

        assert client.post(f"/campaigns/{campaign_id}/brief").status_code == 409
        updated = client.put(
            f"/campaigns/{campaign_id}/brief",
            json={"content_json": BRIEF_CONTENT},
        )
        assert updated.status_code == 409
        assert "cannot be edited" in updated.json()["detail"]


def test_brief_update_rejects_invalid_structured_content(client):
    login(client)
    campaign_id = client.post("/campaigns", json=CAMPAIGN).json()["id"]

    invalid_content = {**BRIEF_CONTENT, "channel_activations": []}
    response = client.put(
        f"/campaigns/{campaign_id}/brief",
        json={"content_json": invalid_content},
    )

    assert response.status_code == 422


def test_brief_generation_failures_return_clear_api_errors(client, monkeypatch):
    login(client)
    campaign_id = client.post("/campaigns", json=CAMPAIGN).json()["id"]

    def missing_key(campaign):
        raise BriefGenerationNotConfigured

    monkeypatch.setattr("app.routers.briefs.generate_brief", missing_key)
    not_configured = client.post(f"/campaigns/{campaign_id}/brief")
    assert not_configured.status_code == 503
    assert "ANTHROPIC_API_KEY" in not_configured.json()["detail"]

    def invalid_provider_response(campaign):
        raise BriefGenerationError

    monkeypatch.setattr(
        "app.routers.briefs.generate_brief",
        invalid_provider_response,
    )
    failed_generation = client.post(f"/campaigns/{campaign_id}/brief")
    assert failed_generation.status_code == 502
    assert failed_generation.json()["detail"] == (
        "The AI provider could not produce a valid brief. Please try again."
    )
