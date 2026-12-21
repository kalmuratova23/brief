from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.dependencies import get_current_user
from app.models import Brief, User
from app.schemas.brief import BriefRead, BriefUpdate
from app.services.brief_generator import (
    BriefGenerationError,
    BriefGenerationNotConfigured,
    generate_brief,
)
from app.services.campaign_access import (
    ensure_campaign_editable,
    get_campaign_for_user,
)

router = APIRouter(prefix="/campaigns", tags=["briefs"])


def _require_specialist(user: User) -> None:
    if user.role != "specialist":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only specialists can generate or edit briefs",
        )


@router.get("/{campaign_id}/brief", response_model=BriefRead | None)
def get_brief(
    campaign_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Brief | None:
    campaign = get_campaign_for_user(campaign_id, current_user, db)
    return db.scalar(select(Brief).where(Brief.campaign_id == campaign.id))


@router.post("/{campaign_id}/brief", response_model=BriefRead)
def generate_campaign_brief(
    campaign_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Brief:
    _require_specialist(current_user)
    campaign = get_campaign_for_user(campaign_id, current_user, db)
    ensure_campaign_editable(campaign)
    try:
        generated = generate_brief(campaign)
    except BriefGenerationNotConfigured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="AI brief generation is not configured. Set ANTHROPIC_API_KEY and try again.",
        )
    except BriefGenerationError:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="The AI provider could not produce a valid brief. Please try again.",
        )

    brief = db.scalar(select(Brief).where(Brief.campaign_id == campaign.id))
    if brief is None:
        brief = Brief(campaign_id=campaign.id, content_json={})
        db.add(brief)

    brief.content_json = generated.content.model_dump(mode="json")
    brief.generated_by_ai = True
    brief.model = generated.model
    brief.generation_ms = generated.generation_ms
    db.commit()
    db.refresh(brief)
    return brief


@router.put("/{campaign_id}/brief", response_model=BriefRead)
def update_campaign_brief(
    campaign_id: int,
    payload: BriefUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Brief:
    _require_specialist(current_user)
    campaign = get_campaign_for_user(campaign_id, current_user, db)
    ensure_campaign_editable(campaign)
    brief = db.scalar(select(Brief).where(Brief.campaign_id == campaign.id))
    if brief is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Generate a brief before editing it",
        )

    brief.content_json = payload.content_json.model_dump(mode="json")
    db.commit()
    db.refresh(brief)
    return brief
