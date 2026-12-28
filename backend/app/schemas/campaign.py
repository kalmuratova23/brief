from datetime import date, datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

Category = Literal["RAC", "BI", "TV", "Mobile"]
Channel = Literal[
    "Kaspi.kz",
    "Instagram",
    "TikTok",
    "YouTube",
    "Google Ads",
    "Yandex",
    "outdoor",
    "in-store POSM",
]
CampaignStatus = Literal["draft", "on_review", "approved", "changes_requested"]


class CampaignFields(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    product: str = Field(min_length=1, max_length=200)
    category: Category
    objective: str = Field(min_length=1, max_length=2000)
    audience: str = Field(min_length=1, max_length=2000)
    channels: list[Channel] = Field(min_length=1)
    budget_kzt: int = Field(ge=0)
    start_date: date
    end_date: date
    kpis: list[str] = Field(min_length=1)
    notes: str | None = Field(default=None, max_length=4000)

    @model_validator(mode="after")
    def validate_date_range(self):
        if self.end_date < self.start_date:
            raise ValueError("end_date must be on or after start_date")
        return self


class CampaignCreate(CampaignFields):
    pass


class CampaignUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    product: str | None = Field(default=None, min_length=1, max_length=200)
    category: Category | None = None
    objective: str | None = Field(default=None, min_length=1, max_length=2000)
    audience: str | None = Field(default=None, min_length=1, max_length=2000)
    channels: list[Channel] | None = Field(default=None, min_length=1)
    budget_kzt: int | None = Field(default=None, ge=0)
    start_date: date | None = None
    end_date: date | None = None
    kpis: list[str] | None = Field(default=None, min_length=1)
    notes: str | None = Field(default=None, max_length=4000)

    @model_validator(mode="before")
    @classmethod
    def reject_null_updates(cls, data: Any) -> Any:
        if isinstance(data, dict):
            null_fields = [
                field
                for field, value in data.items()
                if value is None and field != "notes"
            ]
            if null_fields:
                raise ValueError(f"Fields cannot be null: {', '.join(null_fields)}")
        return data

    @model_validator(mode="after")
    def validate_date_range(self):
        if self.start_date and self.end_date and self.end_date < self.start_date:
            raise ValueError("end_date must be on or after start_date")
        return self


class CampaignRead(CampaignFields):
    model_config = ConfigDict(from_attributes=True)

    id: int
    status: CampaignStatus
    created_by: int
    created_at: datetime
    updated_at: datetime
