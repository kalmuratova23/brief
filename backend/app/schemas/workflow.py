from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.campaign import CampaignStatus


class StatusTransitionRequest(BaseModel):
    to_status: CampaignStatus
    comment: str | None = Field(default=None, max_length=2000)


class StatusChangeRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    campaign_id: int
    from_status: CampaignStatus | None
    to_status: CampaignStatus
    comment: str | None
    changed_by: int
    changed_by_name: str
    changed_at: datetime
