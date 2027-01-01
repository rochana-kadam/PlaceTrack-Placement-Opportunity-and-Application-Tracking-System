from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.database import Base, SessionLocal, engine
from app.routers import admin
from app.routers import auth
from app.routers import coordinator
from app.routers import student
from app.routers.tpo import (
    applications,
    audit_logs,
    companies,
    coordinators as tpo_coordinators,
    dashboard,
    drives,
    jobs,
    notifications,
    reports,
    search,
    settings as tpo_settings,
    students,
)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Optionally initialize schema and seed demo data in cloud deployments."""
    if settings.auto_init_db:
        import app.models  # noqa: F401
        from app.services.seed_service import seed_initial_data

        Base.metadata.create_all(bind=engine)
        if settings.auto_seed_demo:
            with SessionLocal() as db:
                seed_initial_data(db)
                db.commit()
    yield


app = FastAPI(title=settings.app_name, lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_origin_regex=settings.cors_origin_regex or None,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

prefix = settings.api_v1_prefix
app.include_router(admin.router, prefix=prefix)
app.include_router(admin.public_invites_router, prefix=prefix)
app.include_router(auth.router, prefix=prefix)
app.include_router(coordinator.router, prefix=prefix)
app.include_router(student.router, prefix=prefix)
app.include_router(dashboard.router, prefix=prefix)
app.include_router(companies.router, prefix=prefix)
app.include_router(tpo_coordinators.router, prefix=prefix)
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
