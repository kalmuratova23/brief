from datetime import date, timedelta

from sqlalchemy import select

from app.db import get_db
from app.models import Campaign

CAMPAIGN = {
    "name": "Summer Cool Home",
    "product": "WindFree air conditioner",
    "category": "RAC",
    "objective": "Increase online sales.",
    "audience": "Homeowners in Almaty.",
    "channels": ["Kaspi.kz", "Instagram"],
    "budget_kzt": 1_500_000,
    "start_date": str(date.today()),
    "end_date": str(date.today() + timedelta(days=20)),
    "kpis": ["Sales", "Product page visits"],
    "notes": None,
}


def login(client, email="specialist@demo.kz"):
    response = client.post("/auth/login", json={"email": email, "password": "test-password"})
    assert response.status_code == 200


def test_campaign_crud_and_owner_scope(client):
    login(client)
    create_response = client.post("/campaigns", json=CAMPAIGN)

    assert create_response.status_code == 201
    created = create_response.json()
    assert created["created_by"] == 1
    assert created["channels"] == ["Kaspi.kz", "Instagram"]

    list_response = client.get("/campaigns")
    assert [campaign["id"] for campaign in list_response.json()] == [created["id"]]

    update_response = client.patch(f"/campaigns/{created['id']}", json={"budget_kzt": 2_000_000})
    assert update_response.status_code == 200
    assert update_response.json()["budget_kzt"] == 2_000_000

    assert client.get(f"/campaigns/{created['id']}").status_code == 200
    assert client.delete(f"/campaigns/{created['id']}").status_code == 204
    assert client.get(f"/campaigns/{created['id']}").status_code == 404


def test_head_can_view_all_but_cannot_create_or_edit_campaigns(client):
    login(client)
    created = client.post("/campaigns", json=CAMPAIGN).json()
    client.post("/auth/logout")
    login(client, email="head@demo.kz")

    assert len(client.get("/campaigns").json()) == 1
    assert client.get(f"/campaigns/{created['id']}").status_code == 200
    assert client.post("/campaigns", json=CAMPAIGN).status_code == 403
    assert client.patch(f"/campaigns/{created['id']}", json={"name": "Changed"}).status_code == 403


def test_campaign_validation_rejects_bad_dates_and_negative_budget(client):
    login(client)
    bad_dates = {**CAMPAIGN, "start_date": "2027-01-20", "end_date": "2027-01-01"}
    negative_budget = {**CAMPAIGN, "budget_kzt": -1}

    assert client.post("/campaigns", json=bad_dates).status_code == 422
    assert client.post("/campaigns", json=negative_budget).status_code == 422


def test_campaign_patch_rejects_null_fields_except_notes(client):
    login(client)
    campaign = {**CAMPAIGN, "notes": "Initial note"}
    campaign_id = client.post("/campaigns", json=campaign).json()["id"]

    for field in ("name", "start_date", "channels"):
        response = client.patch(f"/campaigns/{campaign_id}", json={field: None})
        assert response.status_code == 422

    response = client.patch(f"/campaigns/{campaign_id}", json={"notes": None})
    assert response.status_code == 200
    assert response.json()["notes"] is None


def test_specialist_cannot_delete_non_draft_campaign(client):
    login(client)
    campaign_id = client.post("/campaigns", json=CAMPAIGN).json()["id"]
    from app.main import app
    session_generator = app.dependency_overrides[get_db]()
    session = next(session_generator)
    campaign = session.scalar(select(Campaign).where(Campaign.id == campaign_id))
    campaign.status = "on_review"
    session.commit()
    session_generator.close()
    assert client.delete(f"/campaigns/{campaign_id}").status_code == 409


def test_specialist_cannot_edit_campaign_after_sending_it_for_review(client):
    login(client)
    campaign_id = client.post("/campaigns", json=CAMPAIGN).json()["id"]
    from app.main import app

    session_generator = app.dependency_overrides[get_db]()
    session = next(session_generator)
    campaign = session.scalar(select(Campaign).where(Campaign.id == campaign_id))
    campaign.status = "on_review"
    session.commit()
    session_generator.close()

    response = client.patch(
        f"/campaigns/{campaign_id}",
        json={"objective": "Change the objective during review."},
    )

    assert response.status_code == 409
    assert "cannot be edited" in response.json()["detail"]
