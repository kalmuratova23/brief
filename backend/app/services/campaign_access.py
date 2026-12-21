from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models import Campaign, User


def get_campaign_for_user(campaign_id: int, user: User, db: Session) -> Campaign:
    campaign = db.get(Campaign, campaign_id)
    if campaign is None or (
        user.role == "specialist" and campaign.created_by != user.id
    ):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Campaign not found",
        )
    return campaign
