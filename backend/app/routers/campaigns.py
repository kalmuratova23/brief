from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.dependencies import get_current_user
from app.models import Campaign, User
from app.schemas.campaign import CampaignCreate, CampaignRead, CampaignUpdate

router = APIRouter(prefix="/campaigns", tags=["campaigns"])


def _campaign_for_user(campaign_id: int, user: User, db: Session) -> Campaign:
    campaign = db.get(Campaign, campaign_id)
    if campaign is None or (user.role == "specialist" and campaign.created_by != user.id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Campaign not found")
    return campaign


@router.post("", response_model=CampaignRead, status_code=status.HTTP_201_CREATED)
def create_campaign(
    payload: CampaignCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Campaign:
    if current_user.role != "specialist":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only specialists can create campaigns")
    campaign = Campaign(**payload.model_dump(), created_by=current_user.id)
    db.add(campaign)
    db.commit()
    db.refresh(campaign)
    return campaign


@router.get("", response_model=list[CampaignRead])
def list_campaigns(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[Campaign]:
    query = select(Campaign).order_by(Campaign.created_at.desc(), Campaign.id.desc())
    if current_user.role == "specialist":
        query = query.where(Campaign.created_by == current_user.id)
    return list(db.scalars(query).all())


@router.get("/{campaign_id}", response_model=CampaignRead)
def get_campaign(
    campaign_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Campaign:
    return _campaign_for_user(campaign_id, current_user, db)


@router.patch("/{campaign_id}", response_model=CampaignRead)
def update_campaign(
    campaign_id: int,
    payload: CampaignUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Campaign:
    if current_user.role != "specialist":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only specialists can edit campaigns")
    campaign = _campaign_for_user(campaign_id, current_user, db)
    changes = payload.model_dump(exclude_unset=True)
    proposed_start = changes.get("start_date", campaign.start_date)
    proposed_end = changes.get("end_date", campaign.end_date)
    if proposed_end < proposed_start:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="end_date must be on or after start_date",
        )
    for field, value in changes.items():
        setattr(campaign, field, value)
    db.commit()
    db.refresh(campaign)
    return campaign


@router.delete("/{campaign_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_campaign(
    campaign_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Response:
    if current_user.role != "specialist":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only specialists can delete campaigns")
    campaign = _campaign_for_user(campaign_id, current_user, db)
    if campaign.status != "draft":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only draft campaigns can be deleted",
        )
    db.delete(campaign)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
