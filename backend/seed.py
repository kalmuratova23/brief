from datetime import date, datetime, timedelta, timezone

from sqlalchemy import select

from app.config import get_settings
from app.db import SessionLocal
from app.models import Brief, Campaign, StatusChange, User
from app.security import hash_password

DEMO_USERS = [
    {"email": "specialist@demo.kz", "name": "Aida Specialist", "role": "specialist"},
    {"email": "head@demo.kz", "name": "Arman Head", "role": "head"},
]

DEMO_STATUS_HISTORY: dict[
    str, list[tuple[str, str, str, str | None, int]]
] = {
    "Summer Cool Home": [
        ("draft", "on_review", "specialist", None, 6),
        ("on_review", "approved", "head", "Approved. The offer and channel plan are clear.", 4),
    ],
    "Built-in Oven Launch": [
        ("draft", "on_review", "specialist", None, 1),
    ],
    "Galaxy Creator Stories": [
        ("draft", "on_review", "specialist", None, 3),
        (
            "on_review",
            "changes_requested",
            "head",
            "Please narrow the creator audience and add clear offer terms.",
            2,
        ),
    ],
    "Kitchen Upgrade Weekend": [
        ("draft", "on_review", "specialist", None, 10),
        ("on_review", "approved", "head", "Approved for the retail weekend.", 8),
    ],
    "Galaxy Trade-in Days": [
        ("draft", "on_review", "specialist", None, 2),
    ],
}

DEMO_BRIEF_CONTENT: dict[str, dict[str, object]] = {
    "Summer Cool Home": {
        "campaign_summary": (
            "Position the air conditioner as a practical way to make everyday "
            "summer routines more comfortable, with a clear ecommerce offer."
        ),
        "audience_insight": (
            "Homeowners comparing cooling options need a simple reason to act "
            "before the hottest weeks arrive."
        ),
        "key_message": "Make room for a cooler, more comfortable summer.",
        "creative_concept": (
            "The comfort edit: small moments at home feel easier when the room "
            "is ready for the day."
        ),
        "creative_direction": (
            "Show believable home routines and product details in a calm, "
            "light-filled setting. Use only approved product claims."
        ),
        "tone_of_voice": ["Reassuring", "Practical", "Warm"],
        "channel_activations": [
            {
                "channel": "Kaspi.kz",
                "idea": "Lead with the approved offer, key product benefits, and a clear path to purchase.",
                "format": "Product page modules",
            },
            {
                "channel": "Instagram",
                "idea": "Show a warm-day-to-evening home routine, with product details in the final frame.",
                "format": "Reel and story sequence",
            },
            {
                "channel": "Google Ads",
                "idea": "Connect high-intent cooling searches to the campaign offer and product page.",
                "format": "Search and shopping ads",
            },
        ],
        "call_to_action": "Explore the campaign offer on Kaspi.kz.",
        "success_metrics": ["Online sales", "Product page visits", "Add-to-cart rate"],
        "mandatories": [
            "Confirm all product and energy-efficiency claims before publishing.",
            "Show current offer terms and product availability.",
        ],
    },
    "Built-in Oven Launch": {
        "campaign_summary": (
            "Introduce the built-in oven range by connecting a kitchen upgrade "
            "to the routines people want from their home."
        ),
        "audience_insight": (
            "People planning a renovation want inspiration, but also need "
            "practical details they can share with a partner or installer."
        ),
        "key_message": "Make the next kitchen upgrade feel considered and personal.",
        "creative_concept": "A kitchen that works for the way you live.",
        "creative_direction": (
            "Pair product-led close-ups with real kitchen moments. Keep feature "
            "claims out until the product team has approved them."
        ),
        "tone_of_voice": ["Considered", "Modern", "Helpful"],
        "channel_activations": [
            {
                "channel": "Instagram",
                "idea": "Create a saveable kitchen-planning sequence with product and showroom details.",
                "format": "Carousel and stories",
            },
            {
                "channel": "YouTube",
                "idea": "Tell a short renovation story that introduces the range without unverified claims.",
                "format": "15-second video",
            },
            {
                "channel": "in-store POSM",
                "idea": "Give shoppers a concise range overview and a QR link to product specifications.",
                "format": "Shelf and showroom display",
            },
        ],
        "call_to_action": "Explore the range and speak with a kitchen specialist.",
        "success_metrics": ["Qualified enquiries", "Product page visits", "Showroom visits"],
        "mandatories": [
            "Use approved product photography and specifications.",
            "Confirm showroom availability and QR destination before launch.",
        ],
    },
    "Galaxy Creator Stories": {
        "campaign_summary": (
            "Build consideration among creators by showing how a smartphone "
            "fits into their everyday creative process."
        ),
        "audience_insight": (
            "Creators respond to useful, personal demonstrations more than "
            "generic claims about what a device can do."
        ),
        "key_message": "Make space for the next idea.",
        "creative_concept": "One day, one creator, one idea taking shape.",
        "creative_direction": (
            "Use creator-led short-form stories with a visible process and "
            "honest first-person narration. Avoid unsupported performance claims."
        ),
        "tone_of_voice": ["Curious", "Confident", "Authentic"],
        "channel_activations": [
            {
                "channel": "TikTok",
                "idea": "Follow a creator from first note to finished post, with a natural product appearance.",
                "format": "Creator short video",
            },
            {
                "channel": "Instagram",
                "idea": "Share a behind-the-scenes cut and a saveable recap of the creator's workflow.",
                "format": "Reel and story",
            },
        ],
        "call_to_action": "Explore the device and find your next creative idea.",
        "success_metrics": ["Engagement rate", "Qualified traffic", "Product consideration"],
        "mandatories": [
            "Include required creator and paid-partnership disclosures.",
            "Verify all product claims and campaign offer terms.",
        ],
    },
    "Kitchen Upgrade Weekend": {
        "campaign_summary": (
            "Drive bundle enquiries during a retail weekend by making the "
            "kitchen-upgrade offer easy to understand and explore."
        ),
        "audience_insight": (
            "Homeowners refreshing a kitchen need a clear starting point and "
            "confidence about what is included in a bundle."
        ),
        "key_message": "A thoughtful kitchen upgrade starts with the right plan.",
        "creative_concept": "From first sketch to a kitchen that feels like yours.",
        "creative_direction": (
            "Use a simple before-and-after planning narrative and clearly show "
            "which products are included in the approved bundle."
        ),
        "tone_of_voice": ["Helpful", "Clear", "Welcoming"],
        "channel_activations": [
            {
                "channel": "Kaspi.kz",
                "idea": "Present bundle contents, price, and availability together on the campaign landing page.",
                "format": "Bundle landing page",
            },
            {
                "channel": "Google Ads",
                "idea": "Capture high-intent searches and direct shoppers to the confirmed weekend offer.",
                "format": "Search ads",
            },
            {
                "channel": "in-store POSM",
                "idea": "Use a concise bundle checklist and direct visitors to a staff consultation.",
                "format": "Counter card and display",
            },
        ],
        "call_to_action": "Visit a participating showroom to plan your upgrade.",
        "success_metrics": ["Bundle sales", "Qualified enquiries", "Showroom visits"],
        "mandatories": [
            "Confirm participating locations, offer dates, and bundle contents.",
            "Keep pricing and availability consistent across channels.",
        ],
    },
    "Galaxy Trade-in Days": {
        "campaign_summary": (
            "Encourage smartphone upgrades by making the trade-in process and "
            "its terms easy to understand."
        ),
        "audience_insight": (
            "People considering an upgrade need clarity on eligibility, device "
            "condition, and how the trade-in value is determined."
        ),
        "key_message": "Your next upgrade starts with a clear trade-in plan.",
        "creative_concept": "Make the move: a straightforward path from old device to new.",
        "creative_direction": (
            "Keep the process visible in three steps. Use product imagery and "
            "avoid implying a guaranteed trade-in value."
        ),
        "tone_of_voice": ["Straightforward", "Optimistic", "Trustworthy"],
        "channel_activations": [
            {
                "channel": "Kaspi.kz",
                "idea": "Explain eligibility and link to the current trade-in terms beside the offer.",
                "format": "Offer landing page",
            },
            {
                "channel": "TikTok",
                "idea": "Show a creator walking through the trade-in steps with clear eligibility notes.",
                "format": "Short explainer video",
            },
            {
                "channel": "Google Ads",
                "idea": "Answer upgrade and trade-in searches with the process and terms up front.",
                "format": "Search ads",
            },
        ],
        "call_to_action": "Check your eligibility and explore the upgrade offer.",
        "success_metrics": ["Trade-in enquiries", "Qualified traffic", "New device sales"],
        "mandatories": [
            "Link to current trade-in eligibility and valuation terms.",
            "Do not promise a fixed value without an approved valuation.",
        ],
    },
}


def seed() -> None:
    password = get_settings().demo_password
    if not password:
        raise RuntimeError("Set DEMO_PASSWORD in the environment before running the seed script.")

    with SessionLocal.begin() as db:
        for user_data in DEMO_USERS:
            user = db.scalar(select(User).where(User.email == user_data["email"]))
            if user is None:
                user = User(**user_data, password_hash=hash_password(password))
                db.add(user)
            else:
                user.name = user_data["name"]
                user.role = user_data["role"]

        db.flush()
        specialist = db.scalar(select(User).where(User.email == "specialist@demo.kz"))
        assert specialist is not None
        if db.scalar(select(Campaign.id).limit(1)) is None:
            today = date.today()
            campaigns = [
                {
                    "name": "Summer Cool Home",
                    "product": "WindFree air conditioner",
                    "category": "RAC",
                    "objective": "Drive summer air-conditioner sales through ecommerce.",
                    "audience": "Homeowners in Almaty and Astana, ages 28-50.",
                    "channels": ["Kaspi.kz", "Instagram", "Google Ads"],
                    "budget_kzt": 8_500_000,
                    "start_date": today + timedelta(days=4),
                    "end_date": today + timedelta(days=35),
                    "kpis": ["Online sales", "Product page visits"],
                    "notes": "Highlight energy efficiency and quiet operation.",
                    "status": "approved",
                },
                {
                    "name": "Built-in Oven Launch",
                    "product": "Built-in Dual Cook oven",
                    "category": "BI",
                    "objective": "Introduce the new built-in oven range.",
                    "audience": "People renovating kitchens and newlyweds.",
                    "channels": ["Instagram", "YouTube", "in-store POSM"],
                    "budget_kzt": 6_200_000,
                    "start_date": today + timedelta(days=12),
                    "end_date": today + timedelta(days=48),
                    "kpis": ["Qualified leads", "Store visits"],
                    "notes": None,
                    "status": "on_review",
                },
                {
                    "name": "Back-to-school Big Screen",
                    "product": "Crystal UHD television",
                    "category": "TV",
                    "objective": "Grow TV sales before the school year begins.",
                    "audience": "Families with school-age children.",
                    "channels": ["Kaspi.kz", "TikTok", "YouTube"],
                    "budget_kzt": 5_000_000,
                    "start_date": today + timedelta(days=24),
                    "end_date": today + timedelta(days=60),
                    "kpis": ["Revenue", "Video completion rate"],
                    "notes": "Include family-friendly content.",
                    "status": "draft",
                },
                {
                    "name": "Galaxy Creator Stories",
                    "product": "Galaxy smartphone",
                    "category": "Mobile",
                    "objective": "Increase consideration among mobile creators.",
                    "audience": "Creators and young professionals, ages 18-30.",
                    "channels": ["TikTok", "Instagram"],
                    "budget_kzt": 11_000_000,
                    "start_date": today - timedelta(days=8),
                    "end_date": today + timedelta(days=20),
                    "kpis": ["Engagement rate", "Qualified traffic"],
                    "notes": None,
                    "status": "changes_requested",
                },
                {
                    "name": "Quiet Comfort Retail",
                    "product": "WindFree air conditioner",
                    "category": "RAC",
                    "objective": "Increase traffic to air-conditioner showrooms.",
                    "audience": "Apartment owners in major cities.",
                    "channels": ["outdoor", "in-store POSM", "Yandex"],
                    "budget_kzt": 4_300_000,
                    "start_date": today + timedelta(days=3),
                    "end_date": today + timedelta(days=27),
                    "kpis": ["Showroom visits", "Calls"],
                    "notes": None,
                    "status": "draft",
                },
                {
                    "name": "Kitchen Upgrade Weekend",
                    "product": "Built-in appliance bundle",
                    "category": "BI",
                    "objective": "Generate bundle enquiries during a retail weekend.",
                    "audience": "Existing homeowners planning a kitchen refresh.",
                    "channels": ["Kaspi.kz", "Google Ads", "in-store POSM"],
                    "budget_kzt": 3_800_000,
                    "start_date": today - timedelta(days=18),
                    "end_date": today - timedelta(days=5),
                    "kpis": ["Bundle sales", "Enquiries"],
                    "notes": None,
                    "status": "approved",
                },
                {
                    "name": "Cinema at Home",
                    "product": "Neo QLED television",
                    "category": "TV",
                    "objective": "Promote premium picture and sound experiences.",
                    "audience": "Entertainment enthusiasts and premium households.",
                    "channels": ["YouTube", "Instagram", "Yandex"],
                    "budget_kzt": 7_400_000,
                    "start_date": today + timedelta(days=40),
                    "end_date": today + timedelta(days=75),
                    "kpis": ["Product consideration", "Sales"],
                    "notes": None,
                    "status": "draft",
                },
                {
                    "name": "Galaxy Trade-in Days",
                    "product": "Galaxy smartphone",
                    "category": "Mobile",
                    "objective": "Encourage upgrades through a trade-in offer.",
                    "audience": "Current smartphone users considering an upgrade.",
                    "channels": ["Kaspi.kz", "TikTok", "Google Ads"],
                    "budget_kzt": 9_100_000,
                    "start_date": today - timedelta(days=2),
                    "end_date": today + timedelta(days=30),
                    "kpis": ["Trade-ins", "New device sales"],
                    "notes": "Confirm offer terms with retail before launch.",
                    "status": "on_review",
                },
            ]
            db.add_all(Campaign(**campaign, created_by=specialist.id) for campaign in campaigns)
            db.flush()

        head = db.scalar(select(User).where(User.email == "head@demo.kz"))
        assert head is not None
        campaign_names = tuple(DEMO_STATUS_HISTORY)
        demo_campaigns = db.scalars(
            select(Campaign).where(
                Campaign.created_by == specialist.id,
                Campaign.name.in_(campaign_names),
            )
        ).all()
        seeded_at = datetime.now(timezone.utc)

        for campaign in demo_campaigns:
            if not db.scalar(
                select(Brief.id).where(Brief.campaign_id == campaign.id)
            ):
                content = DEMO_BRIEF_CONTENT.get(campaign.name)
                if content is not None:
                    db.add(
                        Brief(
                            campaign_id=campaign.id,
                            content_json=content,
                            generated_by_ai=False,
                        )
                    )

            if db.scalar(
                select(StatusChange.id).where(
                    StatusChange.campaign_id == campaign.id
                )
            ):
                continue
            for from_status, to_status, role, comment, days_ago in (
                DEMO_STATUS_HISTORY[campaign.name]
            ):
                changed_by = specialist.id if role == "specialist" else head.id
                db.add(
                    StatusChange(
                        campaign_id=campaign.id,
                        from_status=from_status,
                        to_status=to_status,
                        comment=comment,
                        changed_by=changed_by,
                        changed_at=seeded_at - timedelta(days=days_ago),
                    )
                )


if __name__ == "__main__":
    seed()
