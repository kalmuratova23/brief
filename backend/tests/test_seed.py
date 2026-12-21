from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker

from app.config import Settings
from app.db import Base
from app.models import Brief, Campaign, StatusChange
from app.schemas.brief import BriefContent
import seed as seed_module


def test_seed_includes_manual_briefs_and_approval_history(tmp_path, monkeypatch):
    engine = create_engine(f"sqlite:///{tmp_path / 'seed.db'}")
    Base.metadata.create_all(engine)
    test_session = sessionmaker(bind=engine, expire_on_commit=False)
    monkeypatch.setattr(seed_module, "SessionLocal", test_session)
    monkeypatch.setattr(
        seed_module,
        "get_settings",
        lambda: Settings(
            secret_key="test-secret-key-with-at-least-32-characters",
            demo_password="test-password",
        ),
    )

    seed_module.seed()
    seed_module.seed()

    with test_session() as db:
        campaigns = db.scalars(
            select(Campaign).where(
                Campaign.name.in_(seed_module.DEMO_STATUS_HISTORY)
            )
        ).all()
        briefs = db.scalars(select(Brief)).all()
        changes = db.scalars(select(StatusChange)).all()

        assert len(campaigns) == len(seed_module.DEMO_STATUS_HISTORY)
        assert len(briefs) == len(seed_module.DEMO_BRIEF_CONTENT)
        assert all(not brief.generated_by_ai for brief in briefs)
        assert len(changes) == sum(
            len(history)
            for history in seed_module.DEMO_STATUS_HISTORY.values()
        )

        review_campaign = next(
            campaign for campaign in campaigns if campaign.name == "Built-in Oven Launch"
        )
        assert review_campaign.status == "on_review"

        for campaign in campaigns:
            if campaign.name not in seed_module.DEMO_BRIEF_CONTENT:
                continue
            brief = db.scalar(
                select(Brief).where(Brief.campaign_id == campaign.id)
            )
            assert brief is not None
            content = BriefContent.model_validate(brief.content_json)
            assert {
                activation.channel for activation in content.channel_activations
            } == set(campaign.channels)

            campaign_history = db.scalars(
                select(StatusChange)
                .where(StatusChange.campaign_id == campaign.id)
                .order_by(StatusChange.changed_at, StatusChange.id)
            ).all()
            assert campaign_history[-1].to_status == campaign.status

    engine.dispose()
