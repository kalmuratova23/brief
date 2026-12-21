from datetime import date, timedelta

from app.models import Brief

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
    response = client.post(
        "/auth/login",
        json={"email": email, "password": "test-password"},
    )
    assert response.status_code == 200


def test_status_history_and_role_transitions(client):
    login(client)
    campaign_id = client.post("/campaigns", json=CAMPAIGN).json()["id"]

    assert client.get(f"/campaigns/{campaign_id}/history").json() == []
    missing_brief = client.post(
        f"/campaigns/{campaign_id}/status",
        json={"to_status": "on_review"},
    )
    assert missing_brief.status_code == 409
    assert "brief is required" in missing_brief.json()["detail"]

    from app.db import get_db
    from app.main import app

    session_generator = app.dependency_overrides[get_db]()
    session = next(session_generator)
    session.add(Brief(campaign_id=campaign_id, content_json={}))
    session.commit()
    session_generator.close()

    sent_for_review = client.post(
        f"/campaigns/{campaign_id}/status",
        json={"to_status": "on_review"},
    )
    assert sent_for_review.status_code == 200
    assert sent_for_review.json()["status"] == "on_review"

    client.post("/auth/logout")
    login(client, email="head@demo.kz")
    missing_comment = client.post(
        f"/campaigns/{campaign_id}/status",
        json={"to_status": "changes_requested", "comment": "   "},
    )
    assert missing_comment.status_code == 409
    assert "comment is required" in missing_comment.json()["detail"]

    changes_requested = client.post(
        f"/campaigns/{campaign_id}/status",
        json={
            "to_status": "changes_requested",
            "comment": "Clarify the target audience.",
        },
    )
    assert changes_requested.status_code == 200
    assert changes_requested.json()["status"] == "changes_requested"

    history = client.get(f"/campaigns/{campaign_id}/history")
    assert history.status_code == 200
    assert [
        (entry["from_status"], entry["to_status"], entry["changed_by_name"])
        for entry in history.json()
    ] == [
        ("draft", "on_review", "Demo Specialist"),
        ("on_review", "changes_requested", "Demo Head"),
    ]
    assert history.json()[1]["comment"] == "Clarify the target audience."


def test_dashboard_reports_status_budget_launches_and_saved_time(
    client, monkeypatch
):
    from app.config import Settings
    from app.db import get_db
    from app.main import app
    from app.routers import dashboard

    monkeypatch.setattr(
        dashboard,
        "get_settings",
        lambda: Settings(
            secret_key="test-secret-key-with-at-least-32-characters",
            manual_brief_minutes=40,
            ai_brief_minutes=5,
        ),
    )
    login(client)
    campaign = client.post("/campaigns", json=CAMPAIGN).json()
    session_generator = app.dependency_overrides[get_db]()
    session = next(session_generator)
    session.add(
        Brief(
            campaign_id=campaign["id"],
            content_json={},
            generated_by_ai=True,
        )
    )
    session.commit()
    session_generator.close()

    response = client.get("/dashboard")

    assert response.status_code == 200
    summary = response.json()
    assert summary["campaigns_by_status"] == {
        "draft": 1,
        "on_review": 0,
        "approved": 0,
        "changes_requested": 0,
    }
    assert summary["budget_by_category"]["RAC"] == 1_500_000
    assert [item["id"] for item in summary["upcoming_launches"]] == [
        campaign["id"]
    ]
    assert summary["briefs_generated"] == 1
    assert summary["estimated_time_saved_minutes"] == 35
