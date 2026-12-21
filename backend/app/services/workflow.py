from app.models import Campaign, StatusChange, User
from app.schemas.campaign import CampaignStatus

ROLE_TRANSITIONS: dict[str, set[tuple[CampaignStatus, CampaignStatus]]] = {
    "specialist": {
        ("draft", "on_review"),
        ("changes_requested", "on_review"),
    },
    "head": {
        ("on_review", "approved"),
        ("on_review", "changes_requested"),
    },
}


class WorkflowError(Exception):
    """Raised when a requested campaign status transition is not permitted."""


def transition_campaign(
    campaign: Campaign,
    actor: User,
    to_status: CampaignStatus,
    comment: str | None = None,
    *,
    has_brief: bool,
) -> StatusChange:
    allowed_transitions = ROLE_TRANSITIONS.get(actor.role, set())
    transition = (campaign.status, to_status)
    if transition not in allowed_transitions:
        raise WorkflowError("This status transition is not allowed for your role.")
    if not has_brief:
        raise WorkflowError("A brief is required before this campaign can be reviewed.")

    normalized_comment = comment.strip() if comment and comment.strip() else None
    if to_status == "changes_requested" and normalized_comment is None:
        raise WorkflowError("A comment is required when requesting changes.")

    change = StatusChange(
        campaign_id=campaign.id,
        from_status=campaign.status,
        to_status=to_status,
        comment=normalized_comment,
        changed_by=actor.id,
    )
    campaign.status = to_status
    return change
