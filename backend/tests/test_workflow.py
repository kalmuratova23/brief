import pytest

from app.models import Campaign, User
from app.services.workflow import WorkflowError, transition_campaign


def make_campaign(status: str = "draft") -> Campaign:
    return Campaign(id=1, status=status, created_by=1)


def make_user(role: str, user_id: int = 1) -> User:
    return User(
        id=user_id,
        email=f"{role}@demo.kz",
        name=f"Demo {role.title()}",
        role=role,
        password_hash="unused",
    )


@pytest.mark.parametrize(
    ("role", "from_status", "to_status"),
    [
        ("specialist", "draft", "on_review"),
        ("specialist", "changes_requested", "on_review"),
        ("head", "on_review", "approved"),
        ("head", "on_review", "changes_requested"),
    ],
)
def test_allowed_status_transitions(role, from_status, to_status):
    campaign = make_campaign(from_status)
    comment = "Please update the launch message." if to_status == "changes_requested" else None

    change = transition_campaign(
        campaign,
        make_user(role),
        to_status,
        comment,
        has_brief=True,
    )

    assert campaign.status == to_status
    assert change.from_status == from_status
    assert change.to_status == to_status
    assert change.comment == comment


@pytest.mark.parametrize(
    ("role", "from_status", "to_status"),
    [
        ("specialist", "on_review", "approved"),
        ("specialist", "draft", "changes_requested"),
        ("head", "draft", "on_review"),
        ("head", "approved", "on_review"),
    ],
)
def test_rejects_transitions_not_allowed_for_role(role, from_status, to_status):
    campaign = make_campaign(from_status)

    with pytest.raises(WorkflowError, match="not allowed"):
        transition_campaign(
            campaign,
            make_user(role),
            to_status,
            has_brief=True,
        )

    assert campaign.status == from_status


@pytest.mark.parametrize("comment", [None, "", "   "])
def test_requesting_changes_requires_nonempty_comment(comment):
    campaign = make_campaign("on_review")

    with pytest.raises(WorkflowError, match="comment is required"):
        transition_campaign(
            campaign,
            make_user("head"),
            "changes_requested",
            comment,
            has_brief=True,
        )

    assert campaign.status == "on_review"


def test_change_request_comment_is_trimmed():
    campaign = make_campaign("on_review")

    change = transition_campaign(
        campaign,
        make_user("head"),
        "changes_requested",
        "  Clarify the target audience.  ",
        has_brief=True,
    )

    assert change.comment == "Clarify the target audience."


@pytest.mark.parametrize(
    ("role", "from_status", "to_status"),
    [
        ("specialist", "draft", "on_review"),
        ("head", "on_review", "approved"),
        ("head", "on_review", "changes_requested"),
    ],
)
def test_review_transitions_require_a_brief(role, from_status, to_status):
    campaign = make_campaign(from_status)

    with pytest.raises(WorkflowError, match="A brief is required"):
        transition_campaign(
            campaign,
            make_user(role),
            to_status,
            comment="Please revise the message." if to_status == "changes_requested" else None,
            has_brief=False,
        )

    assert campaign.status == from_status
