from datetime import date, timedelta

from sqlalchemy import select

from app.config import get_settings
from app.db import SessionLocal
from app.models import Campaign, User
from app.security import hash_password

DEMO_USERS = [
    {"email": "specialist@demo.kz", "name": "Aida Specialist", "role": "specialist"},
    {"email": "head@demo.kz", "name": "Arman Head", "role": "head"},
]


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


if __name__ == "__main__":
    seed()
