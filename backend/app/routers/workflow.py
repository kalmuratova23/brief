from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.dependencies import get_current_user
from app.models import Brief, Campaign, StatusChange, User
from app.schemas.campaign import CampaignRead
from app.schemas.workflow import StatusChangeRead, StatusTransitionRequest
from app.services.campaign_access import get_campaign_for_user
from app.services.workflow import WorkflowError, transition_campaign

router = APIRouter(prefix="/campaigns", tags=["workflow"])


@router.get("/{campaign_id}/history", response_model=list[StatusChangeRead])
def get_status_history(
    campaign_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[StatusChangeRead]:
    campaign = get_campaign_for_user(campaign_id, current_user, db)
    rows = db.execute(
        select(StatusChange, User.name)
        .join(User, User.id == StatusChange.changed_by)
        .where(StatusChange.campaign_id == campaign.id)
        .order_by(StatusChange.changed_at.asc(), StatusChange.id.asc())
    ).all()
    return [
        StatusChangeRead(
            id=change.id,
            campaign_id=change.campaign_id,
            from_status=change.from_status,
            to_status=change.to_status,
            comment=change.comment,
            changed_by=change.changed_by,
            changed_by_name=changed_by_name,
            changed_at=change.changed_at,
        )
        for change, changed_by_name in rows
    ]


@router.post("/{campaign_id}/status", response_model=CampaignRead)
def change_campaign_status(
    campaign_id: int,
    payload: StatusTransitionRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Campaign:
    campaign = get_campaign_for_user(campaign_id, current_user, db)
    has_brief = db.scalar(
        select(Brief.id).where(Brief.campaign_id == campaign.id)
    ) is not None
    try:
        change = transition_campaign(
            campaign,
            current_user,
            payload.to_status,
            payload.comment,
            has_brief=has_brief,
        )
    except WorkflowError as error:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(error),
        ) from error

    db.add(change)
    db.commit()
    db.refresh(campaign)
    return campaign
