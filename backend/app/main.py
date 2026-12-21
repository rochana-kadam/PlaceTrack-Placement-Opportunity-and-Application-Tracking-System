from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.database import Base, SessionLocal, engine
from app.models import *  # noqa: F401, F403
from app.routers import auth
from app.routers.tpo import (
    applications,
    audit_logs,
    companies,
    dashboard,
    drives,
    jobs,
    notifications,
    reports,
    search,
    settings as tpo_settings,
    students,
)
from app.services.seed_service import seed_initial_data


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Ensure tables exist and seed initial demo records when empty."""
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_initial_data(db)
    finally:
        db.close()
    yield


app = FastAPI(title=settings.app_name, lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

prefix = settings.api_v1_prefix
app.include_router(auth.router, prefix=prefix)
app.include_router(dashboard.router, prefix=prefix)
app.include_router(companies.router, prefix=prefix)
app.include_router(jobs.router, prefix=prefix)
app.include_router(drives.router, prefix=prefix)
app.include_router(applications.router, prefix=prefix)
app.include_router(students.router, prefix=prefix)
app.include_router(reports.router, prefix=prefix)
app.include_router(notifications.router, prefix=prefix)
app.include_router(tpo_settings.router, prefix=prefix)
app.include_router(audit_logs.router, prefix=prefix)
app.include_router(search.router, prefix=prefix)


@app.get("/health")
def health_check() -> dict[str, str]:
    """Simple service readiness probe."""
    return {"status": "ok"}
