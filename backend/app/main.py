from fastapi import FastAPI

from app.routers import auth, briefs, campaigns, dashboard, workflow

app = FastAPI(title="BriefFlow API", version="0.1.0")
app.include_router(auth.router)
app.include_router(campaigns.router)
app.include_router(briefs.router)
app.include_router(workflow.router)
app.include_router(dashboard.router)


@app.get("/health", tags=["health"])
def health() -> dict[str, str]:
    return {"status": "ok"}
