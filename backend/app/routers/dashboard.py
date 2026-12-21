from datetime import date, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from sqlalchemy.sql import Select

from app.config import get_settings
from app.db import get_db
from app.dependencies import get_current_user
from app.models import Brief, Campaign, User
from app.schemas.campaign import CampaignRead, CampaignStatus, Category
from app.schemas.dashboard import DashboardSummary

router = APIRouter(prefix="/dashboard", tags=["dashboard"])
STATUSES: tuple[CampaignStatus, ...] = (
    "draft",
    "on_review",
    "approved",
    "changes_requested",
)
CATEGORIES: tuple[Category, ...] = ("RAC", "BI", "TV", "Mobile")


def _scope_campaigns(query: Select, user: User) -> Select:
    if user.role == "specialist":
        return query.where(Campaign.created_by == user.id)
    return query


@router.get("", response_model=DashboardSummary)
def get_dashboard(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DashboardSummary:
    status_rows = db.execute(
        _scope_campaigns(
            select(Campaign.status, func.count(Campaign.id)).group_by(Campaign.status),
            current_user,
        )
    ).all()
    campaigns_by_status = {status: 0 for status in STATUSES}
    campaigns_by_status.update(
        {campaign_status: count for campaign_status, count in status_rows}
    )

    budget_rows = db.execute(
        _scope_campaigns(
            select(
                Campaign.category,
                func.coalesce(func.sum(Campaign.budget_kzt), 0),
            ).group_by(Campaign.category),
            current_user,
        )
    ).all()
    budget_by_category = {category: 0 for category in CATEGORIES}
    budget_by_category.update(
        {category: int(amount) for category, amount in budget_rows}
    )

    today = date.today()
    upcoming_query = (
        select(Campaign)
        .where(
            Campaign.start_date >= today,
            Campaign.start_date <= today + timedelta(days=14),
        )
        .order_by(Campaign.start_date.asc(), Campaign.id.asc())
    )
    upcoming_launches = list(
        db.scalars(_scope_campaigns(upcoming_query, current_user)).all()
    )

    briefs_query = (
        select(func.count(Brief.id))
        .join(Campaign, Brief.campaign_id == Campaign.id)
        .where(Brief.generated_by_ai.is_(True))
    )
    briefs_generated = db.scalar(_scope_campaigns(briefs_query, current_user)) or 0
    settings = get_settings()

    return DashboardSummary(
        campaigns_by_status=campaigns_by_status,
        budget_by_category=budget_by_category,
        upcoming_launches=[
            CampaignRead.model_validate(campaign) for campaign in upcoming_launches
        ],
        briefs_generated=briefs_generated,
        estimated_time_saved_minutes=briefs_generated
        * (settings.manual_brief_minutes - settings.ai_brief_minutes),
    )
