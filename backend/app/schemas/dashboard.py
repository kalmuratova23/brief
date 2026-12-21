from pydantic import BaseModel

from app.schemas.campaign import CampaignRead, Category


class DashboardSummary(BaseModel):
    campaigns_by_status: dict[str, int]
    budget_by_category: dict[Category, int]
    upcoming_launches: list[CampaignRead]
    briefs_generated: int
    estimated_time_saved_minutes: int
