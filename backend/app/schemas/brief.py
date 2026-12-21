from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.schemas.campaign import Channel


class ChannelActivation(BaseModel):
    model_config = ConfigDict(extra="forbid")

    channel: Channel
    idea: str = Field(min_length=1, max_length=1000)
    format: str = Field(min_length=1, max_length=300)


class BriefContent(BaseModel):
    model_config = ConfigDict(extra="forbid")

    campaign_summary: str = Field(min_length=1, max_length=2000)
    audience_insight: str = Field(min_length=1, max_length=2000)
    key_message: str = Field(min_length=1, max_length=1000)
    creative_concept: str = Field(min_length=1, max_length=2000)
    creative_direction: str = Field(min_length=1, max_length=2000)
    tone_of_voice: list[str] = Field(min_length=1, max_length=8)
    channel_activations: list[ChannelActivation] = Field(min_length=1, max_length=8)
    call_to_action: str = Field(min_length=1, max_length=500)
    success_metrics: list[str] = Field(min_length=1, max_length=10)
    mandatories: list[str] = Field(min_length=1, max_length=10)

    @model_validator(mode="after")
    def validate_unique_channels(self):
        activation_channels = [
            activation.channel for activation in self.channel_activations
        ]
        if len(activation_channels) != len(set(activation_channels)):
            raise ValueError("Each campaign channel must have exactly one activation")
        return self


class BriefRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    campaign_id: int
    content_json: BriefContent
    generated_by_ai: bool
    model: str | None
    generation_ms: int | None
    created_at: datetime
    updated_at: datetime


class BriefUpdate(BaseModel):
    content_json: BriefContent
