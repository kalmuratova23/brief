from datetime import date, datetime
from typing import TYPE_CHECKING

from sqlalchemy import (
    JSON,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    String,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base

if TYPE_CHECKING:
    from app.models.brief import Brief
    from app.models.status_change import StatusChange
    from app.models.user import User


class Campaign(Base):
    __tablename__ = "campaigns"
    __table_args__ = (
        CheckConstraint("category IN ('RAC', 'BI', 'TV', 'Mobile')", name="ck_campaign_category"),
        CheckConstraint(
            "status IN ('draft', 'on_review', 'approved', 'changes_requested')",
            name="ck_campaign_status",
        ),
        CheckConstraint("budget_kzt >= 0", name="ck_campaign_budget_nonnegative"),
        CheckConstraint("end_date >= start_date", name="ck_campaign_dates"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(200))
    product: Mapped[str] = mapped_column(String(200))
    category: Mapped[str] = mapped_column(String(20))
    objective: Mapped[str] = mapped_column(String(2000))
    audience: Mapped[str] = mapped_column(String(2000))
    channels: Mapped[list[str]] = mapped_column(JSON)
    budget_kzt: Mapped[int] = mapped_column(Integer)
    start_date: Mapped[date] = mapped_column(Date)
    end_date: Mapped[date] = mapped_column(Date)
    kpis: Mapped[list[str]] = mapped_column(JSON)
    notes: Mapped[str | None] = mapped_column(String(4000), nullable=True)
    status: Mapped[str] = mapped_column(String(30), default="draft", server_default="draft")
    created_by: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    creator: Mapped["User"] = relationship(back_populates="campaigns")
    briefs: Mapped[list["Brief"]] = relationship(
        back_populates="campaign", cascade="all, delete-orphan"
    )
    status_changes: Mapped[list["StatusChange"]] = relationship(
        back_populates="campaign", cascade="all, delete-orphan"
    )
