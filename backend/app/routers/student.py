from datetime import date, datetime, timezone
from pathlib import Path
import re
from typing import Any
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.security import hash_password, verify_password
from app.dependencies.auth import get_current_user
from app.models import Application, ApplicationStatusHistory, Certification, JobOpportunity, Notification, Resume, SavedOpportunity, StudentAcademicDetails, StudentProfile, StudentProject, StudentSkill, User
from app.schemas.auth import LoginResponse, UserSummary
from app.core.security import create_access_token

router = APIRouter(tags=["Student"])
UPLOAD_DIR = Path(__file__).resolve().parents[2] / "uploads" / "resumes"
PHOTO_DIR = Path(__file__).resolve().parents[2] / "uploads" / "profile-photos"
CERTIFICATE_DIR = Path(__file__).resolve().parents[2] / "uploads" / "certificates"
MAX_RESUME_BYTES = 5 * 1024 * 1024
MAX_CERTIFICATE_BYTES = 10 * 1024 * 1024
STUDENT_PREFERENCE_KEYS = {
    "applicationStatusUpdates": ("coordinator_status_updates", True),
    "interviewAssessmentReminders": ("interview_assessment_reminders", True),
    "newPlacementOpportunities": ("new_opportunity_activity", False),
    "importantDeadlineReminders": ("upcoming_deadlines", True),
}


def student_preferences(stored: dict | None) -> dict:
    """Expose Student UI aliases while retaining shared and unknown keys."""
    result = dict(stored or {})
    for frontend_key, (canonical_key, default) in STUDENT_PREFERENCE_KEYS.items():
        value = result.get(canonical_key, result.get(frontend_key, default))
        result[frontend_key] = value if isinstance(value, bool) else default
    return result

class Registration(BaseModel):
    fullName: str = Field(min_length=1, max_length=120)
    collegeEmail: str = Field(min_length=3, max_length=180)
    contactNumber: str = Field(min_length=10, max_length=40)
    studentId: str = Field(min_length=2, max_length=30)
    course: str = Field(min_length=1, max_length=50)
    academicYear: str = Field(min_length=1, max_length=30)
    division: str = ""
    department: str = ""
    password: str = Field(min_length=8, max_length=128)

class PasswordChange(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)

class PreferencesPayload(BaseModel):
    preferences: dict[str, Any]

class NamePayload(BaseModel):
    name: str = Field(min_length=1, max_length=180)

class SkillListPayload(BaseModel):
    category: str = Field(min_length=1, max_length=40)
    items: list[str] = Field(max_length=100)

class CertificationPayload(BaseModel):
    name: str = Field(min_length=1, max_length=180)
    issuer: str = Field(default="", max_length=180)
    issue_date: date | None = None
    expiry_date: date | None = None
    credential_url: str = Field(default="", max_length=500)
    @field_validator("credential_url")
    @classmethod
    def safe_credential_url(cls, value):
        if value and not value.lower().startswith(("https://", "http://")) and not re.fullmatch(r"/student/certifications/\d+/file", value): raise ValueError("Credential URLs must use HTTP or HTTPS.")
        return value

class ProjectPayload(BaseModel):
    name: str = Field(min_length=1, max_length=180)
    description: str = Field(default="", max_length=5000)
    technologies: str = Field(default="", max_length=500)
    project_url: str = Field(default="", max_length=500)
    @field_validator("project_url")
    @classmethod
    def safe_project_url(cls, value):
        if value and not value.lower().startswith(("https://", "http://")): raise ValueError("Project URLs must use HTTP or HTTPS.")
        return value

class ApplicationCreate(BaseModel):
    opportunity_id: int = Field(gt=0)

class ProfileUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    contact_number: str | None = Field(default=None, max_length=40)
    gender: str | None = Field(default=None, max_length=30)
    city: str | None = Field(default=None, max_length=120)
    linkedin_url: str | None = Field(default=None, max_length=300)
    github_url: str | None = Field(default=None, max_length=300)
    portfolio_url: str | None = Field(default=None, max_length=300)
    @field_validator("linkedin_url", "github_url", "portfolio_url")
    @classmethod
    def safe_profile_url(cls, value):
        if value and not value.lower().startswith(("https://", "http://")): raise ValueError("Profile URLs must use HTTP or HTTPS.")
        return value

class AcademicUpdate(BaseModel):
    details: dict[str, str] = Field(max_length=60)
    @field_validator("details")
    @classmethod
    def bounded_details(cls, value):
        if any(len(key)>80 or len(item)>500 for key,item in value.items()):
            raise ValueError("Academic field names or values exceed the supported length.")
        return value

def student_profile(user: User, db: Session) -> StudentProfile:
    if user.role != "student":
        raise HTTPException(403, "Student access is required.")
    profile = db.scalar(select(StudentProfile).where(StudentProfile.user_id == user.id))
    if not profile:
        raise HTTPException(404, "Student profile was not found.")
    return profile

def commit_or_rollback(db: Session) -> None:
    """Keep a failed write from leaving this request's session unusable."""
    try:
        Session.commit(db)
    except Exception:
        db.rollback()
        raise

def flush_or_rollback(db: Session) -> None:
    """Rollback immediately when a constraint fails during an explicit flush."""
    try:
        Session.flush(db)
    except Exception:
        db.rollback()
        raise

def profile_out(p: StudentProfile) -> dict:
    u = p.user
    acad = getattr(p, "academic_details", None)
    acad_details = acad.details if acad and isinstance(acad.details, dict) else {}
    return {"id":p.id,"student_id":p.student_code,"full_name":u.name,"email":u.email,"contact_number":u.contact_number,
      "course":p.course,"academic_year":p.academic_year,"current_semester":p.current_semester,
      "division":str(acad_details.get("division", "") or ""),
      "department":str(acad_details.get("department", "") or ""),
      "tenth_pct":p.tenth_pct,"twelfth_pct":p.twelfth_pct,"grad_college":p.grad_college,"grad_pct":p.grad_pct,
      "backlogs":p.backlogs,"skills":p.skills or [],"gender":p.gender,"city":p.city,"linkedin_url":p.linkedin_url,
      "github_url":p.github_url,"portfolio_url":p.portfolio_url,"placement_status":p.placement_status,
      "academic_details": acad_details}

@router.post("/auth/register", response_model=LoginResponse, status_code=201)
def register(payload: Registration, db: Session = Depends(get_db)):
    email = str(payload.collegeEmail).lower().strip()
    if "@" not in email or "." not in email.rsplit("@", 1)[-1]: raise HTTPException(422, "Enter a valid college email address.")
    if db.scalar(select(User.id).where(User.email == email)):
        raise HTTPException(409, "An account with this email already exists.")
    if db.scalar(select(StudentProfile.id).where(StudentProfile.student_code == payload.studentId.strip())):
        raise HTTPException(409, "This student ID is already registered.")
    user = User(name=payload.fullName.strip(), email=email, password_hash=hash_password(payload.password), role="student", contact_number=payload.contactNumber.strip())
    db.add(user)
    try:
        flush_or_rollback(db)
        db.add(StudentProfile(user_id=user.id, student_code=payload.studentId.strip(), course=payload.course, academic_year=payload.academicYear,
           current_semester="", skills=[]))
        flush_or_rollback(db)
        profile = db.scalar(select(StudentProfile).where(StudentProfile.user_id == user.id))
        db.add(StudentAcademicDetails(student_id=profile.id, details={"division": payload.division, "department": payload.department}))
        commit_or_rollback(db)
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Email or student ID is already registered.")
    except Exception:
        db.rollback()
        raise
    db.refresh(user)
    return LoginResponse(access_token=create_access_token(str(user.id), user.role), user=UserSummary.model_validate(user))

@router.get("/student/profile")
def get_profile(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return profile_out(student_profile(user, db))

@router.put("/student/profile")
def update_profile(payload: ProfileUpdate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    p = student_profile(user, db)
    values = payload.model_dump(exclude_unset=True, exclude_none=True)
    if "full_name" in values: user.name = values.pop("full_name")
    if "contact_number" in values: user.contact_number = values.pop("contact_number")
    for key, value in values.items(): setattr(p, key, value)
    commit_or_rollback(db); db.refresh(p)
    return profile_out(p)

@router.post("/student/profile/photo",status_code=201)
async def upload_profile_photo(file:UploadFile=File(...),user:User=Depends(get_current_user),db:Session=Depends(get_db)):
    p=student_profile(user,db)
    data=await file.read(2*1024*1024+1)
    if len(data)>2*1024*1024:raise HTTPException(413,"Profile photos must be 2 MB or smaller.")
    ext=Path(file.filename or "").suffix.lower()
    jpeg=ext in {".jpg",".jpeg"} and len(data)>=4 and data.startswith(b"\xff\xd8\xff") and data.endswith(b"\xff\xd9")
    png=ext==".png" and len(data)>=24 and data.startswith(b"\x89PNG\r\n\x1a\n") and data[12:16]==b"IHDR" and int.from_bytes(data[16:20],"big") in range(1,10001) and int.from_bytes(data[20:24],"big") in range(1,10001)
    valid=jpeg or png
    if not valid:raise HTTPException(415,"Upload a valid JPG or PNG image.")
    PHOTO_DIR.mkdir(parents=True,exist_ok=True); key=f"{uuid4().hex}{ext}";(PHOTO_DIR/key).write_bytes(data)
    old=p.profile_photo_storage;p.profile_photo_storage=key
    try:
        commit_or_rollback(db)
    except Exception:
        (PHOTO_DIR/key).unlink(missing_ok=True)
        raise
    if old:(PHOTO_DIR/old).unlink(missing_ok=True)
    return {"url":"/api/v1/student/profile/photo"}

@router.get("/student/profile/photo")
def get_profile_photo(user:User=Depends(get_current_user),db:Session=Depends(get_db)):
    p=student_profile(user,db)
    if not p.profile_photo_storage:raise HTTPException(404,"Profile photo not found.")
    path=PHOTO_DIR/p.profile_photo_storage
    if not path.is_file():raise HTTPException(404,"Profile photo not found.")
    media="image/png" if path.suffix==".png" else "image/jpeg"
    return FileResponse(path,media_type=media)

@router.get("/student/academics")
def get_academics(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    p = student_profile(user, db)
    record = db.scalar(select(StudentAcademicDetails).where(StudentAcademicDetails.student_id == p.id))
    return {"details": record.details if record else {}, "course": p.course, "academic_year": p.academic_year,
            "current_semester": p.current_semester, "tenth_pct": p.tenth_pct, "twelfth_pct": p.twelfth_pct,
            "grad_college": p.grad_college, "grad_pct": p.grad_pct, "backlogs": p.backlogs}

@router.put("/student/academics")
def update_academics(payload: AcademicUpdate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    p = student_profile(user, db)
    obj = db.scalar(select(StudentAcademicDetails).where(StudentAcademicDetails.student_id == p.id))
    details = dict(obj.details if obj else {})
    details.update(payload.details)
    def score(key, allow_bare_cgpa: bool = False):
        raw = str(details.get(key, "")).strip()
        if not raw:
            return None
        normalized = raw.replace(" ", "").lower()
        has_percent = "%" in normalized
        has_cgpa_scale = "/10" in normalized
        value = raw.replace("%", "")
        if "/" in value:
            value = value.split("/", 1)[0].strip()
        try:
            number = float(value)
        except ValueError:
            return None
        if has_cgpa_scale or (allow_bare_cgpa and not has_percent and 0 <= number <= 10):
            computed = round(number * 10, 2)
        else:
            computed = round(number, 2)
        if not (0 <= computed <= 100):
            raise HTTPException(422, f"Score for '{key}' must be between 0 and 100.")
        return computed
    raw_backlogs = details.get("currentActiveBacklogs", None)
    if raw_backlogs is not None and str(raw_backlogs).strip() != "":
        backlog_str = str(raw_backlogs).strip()
        if not backlog_str.isdigit():
            raise HTTPException(422, "Active backlogs must be a non-negative whole number.")
        p.backlogs = int(backlog_str)
    p.tenth_school = details.get("tenthInstitution", p.tenth_school)[:150]
    p.twelfth_college = details.get("twelfthInstitution", p.twelfth_college)[:150]
    p.grad_college = details.get("graduationInstitution", p.grad_college)[:150]
    tenth_val = score("tenthPercentage")
    twelfth_val = score("twelfthPercentage")
    grad_val = score("graduationScore", allow_bare_cgpa=True)
    p.tenth_pct = tenth_val if tenth_val is not None else p.tenth_pct
    p.twelfth_pct = twelfth_val if twelfth_val is not None else p.twelfth_pct
    p.grad_pct = grad_val if grad_val is not None else p.grad_pct
    p.course = details.get("currentCourse", p.course)[:50]
    p.academic_year = details.get("currentYear", p.academic_year)[:30]
    if obj: obj.details = details
    else: db.add(StudentAcademicDetails(student_id=p.id, details=details))
    commit_or_rollback(db); return {"details": details}

@router.get("/student/skills")
def list_skills(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    p = student_profile(user, db)
    rows = db.scalars(select(StudentSkill).where(StudentSkill.student_id == p.id)).all()
    if not rows: return [{"id": None, "name": name, "category": "Other"} for name in (p.skills or [])]
    return [{"id": row.id, "name": row.skill_name, "category": row.category} for row in rows]

@router.put("/student/skills")
def replace_skill_category(payload: SkillListPayload, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    p = student_profile(user, db)
    names=[]; seen=set()
    for item in payload.items:
        name=item.strip(); folded=name.casefold()
        if name and folded not in seen: names.append(name); seen.add(folded)
    if any(len(name) > 100 for name in names): raise HTTPException(422, "Skill names must be 100 characters or fewer.")
    old = db.scalars(select(StudentSkill).where(StudentSkill.student_id == p.id, StudentSkill.category == payload.category)).all()
    try:
        for row in old: db.delete(row)
        flush_or_rollback(db)
        for name in names: db.add(StudentSkill(student_id=p.id, skill_name=name, category=payload.category))
        flush_or_rollback(db)
        p.skills = [s.skill_name for s in db.scalars(select(StudentSkill).where(StudentSkill.student_id == p.id)).all()]
        commit_or_rollback(db)
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "A skill with that name already exists.")
    return list_skills(user, db)

@router.post("/student/skills", status_code=201)
def add_skill(payload: dict, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    p = student_profile(user, db); name = str(payload.get("name", "")).strip()
    if not name or len(name) > 100: raise HTTPException(422, "Skill name is required and must be under 100 characters.")
    category=str(payload.get("category", "Other"))[:40]
    if db.scalar(select(StudentSkill.id).where(StudentSkill.student_id == p.id, StudentSkill.category==category, func.lower(StudentSkill.skill_name) == name.lower())): raise HTTPException(409, "Skill already exists.")
    obj=StudentSkill(student_id=p.id, skill_name=name, category=category); db.add(obj)
    p.skills = [s.skill_name for s in db.scalars(select(StudentSkill).where(StudentSkill.student_id == p.id)).all()] + [name]
    try:
        commit_or_rollback(db)
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Skill already exists.")
    db.refresh(obj)
    return {"id":obj.id,"name":obj.skill_name}

@router.delete("/student/skills/{skill_id}", status_code=204)
def delete_skill(skill_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    p=student_profile(user,db); obj=db.get(StudentSkill,skill_id)
    if not obj or obj.student_id != p.id: raise HTTPException(404,"Skill not found.")
    db.delete(obj)
    p.skills = [s.skill_name for s in db.scalars(select(StudentSkill).where(StudentSkill.student_id == p.id, StudentSkill.id != skill_id)).all()]
    commit_or_rollback(db)

@router.get("/student/certifications")
def list_certifications(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    p=student_profile(user,db); rows=db.scalars(select(Certification).where(Certification.student_id==p.id).order_by(Certification.id)).all()
    return [{"id":r.id,"name":r.name,"issuer":r.issuer,"issue_date":r.issue_date,"expiry_date":r.expiry_date,"credential_url":r.credential_url} for r in rows]

@router.post("/student/certifications",status_code=201)
def create_certification(payload:CertificationPayload,user:User=Depends(get_current_user),db:Session=Depends(get_db)):
    p=student_profile(user,db); obj=Certification(student_id=p.id,**payload.model_dump());db.add(obj);commit_or_rollback(db);db.refresh(obj)
    return {"id":obj.id,**payload.model_dump()}

@router.post("/student/certifications/{item_id}/file",status_code=201)
async def upload_certification_file(item_id:int,file:UploadFile=File(...),user:User=Depends(get_current_user),db:Session=Depends(get_db)):
    p=student_profile(user,db);obj=db.get(Certification,item_id)
    if not obj or obj.student_id!=p.id:raise HTTPException(404,"Certification not found.")
    if Path(file.filename or "").suffix.lower()!=".pdf" or file.content_type not in ("application/pdf","application/octet-stream"):
        raise HTTPException(415,"Upload a PDF certificate.")
    content=await file.read(MAX_CERTIFICATE_BYTES+1)
    if len(content)>MAX_CERTIFICATE_BYTES:raise HTTPException(413,"Certificate PDFs must be 10 MB or smaller.")
    if not content.startswith(b"%PDF-"):raise HTTPException(415,"Uploaded file is not a valid PDF.")
    CERTIFICATE_DIR.mkdir(parents=True,exist_ok=True);storage=f"{item_id}.pdf";(CERTIFICATE_DIR/storage).write_bytes(content)
    obj.credential_url=f"/student/certifications/{item_id}/file"
    try:commit_or_rollback(db)
    except Exception:
        raise
    return {"credential_url":obj.credential_url,"file_name":Path(file.filename).name}

@router.get("/student/certifications/{item_id}/file")
def download_certification_file(item_id:int,user:User=Depends(get_current_user),db:Session=Depends(get_db)):
    p=student_profile(user,db);obj=db.get(Certification,item_id)
    if not obj or obj.student_id!=p.id or obj.credential_url!=f"/student/certifications/{item_id}/file":raise HTTPException(404,"Certificate file not found.")
    path=CERTIFICATE_DIR/f"{item_id}.pdf"
    if not path.is_file():raise HTTPException(404,"Certificate file not found.")
    return FileResponse(path,filename=path.name,media_type="application/pdf")

@router.put("/student/certifications/{item_id}")
def update_certification(item_id:int,payload:CertificationPayload,user:User=Depends(get_current_user),db:Session=Depends(get_db)):
    p=student_profile(user,db);obj=db.get(Certification,item_id)
    if not obj or obj.student_id!=p.id:raise HTTPException(404,"Certification not found.")
    for key,value in payload.model_dump().items():setattr(obj,key,value)
    commit_or_rollback(db)
    if not obj.credential_url.startswith("/student/certifications/"):(CERTIFICATE_DIR/f"{item_id}.pdf").unlink(missing_ok=True)
    return {"id":obj.id,**payload.model_dump()}

@router.delete("/student/certifications/{item_id}",status_code=204)
def delete_certification(item_id:int,user:User=Depends(get_current_user),db:Session=Depends(get_db)):
    p=student_profile(user,db);obj=db.get(Certification,item_id)
    if not obj or obj.student_id!=p.id:raise HTTPException(404,"Certification not found.")
    db.delete(obj);commit_or_rollback(db);(CERTIFICATE_DIR/f"{item_id}.pdf").unlink(missing_ok=True)

@router.get("/student/projects")
def list_projects(user:User=Depends(get_current_user),db:Session=Depends(get_db)):
    p=student_profile(user,db);rows=db.scalars(select(StudentProject).where(StudentProject.student_id==p.id).order_by(StudentProject.id)).all()
    return [{"id":r.id,"name":r.name,"description":r.description,"technologies":r.technologies,"project_url":r.project_url} for r in rows]

@router.post("/student/projects",status_code=201)
def create_project(payload:ProjectPayload,user:User=Depends(get_current_user),db:Session=Depends(get_db)):
    p=student_profile(user,db);obj=StudentProject(student_id=p.id,**payload.model_dump());db.add(obj);commit_or_rollback(db);db.refresh(obj);return {"id":obj.id,**payload.model_dump()}

@router.put("/student/projects/{item_id}")
def update_project(item_id:int,payload:ProjectPayload,user:User=Depends(get_current_user),db:Session=Depends(get_db)):
    p=student_profile(user,db);obj=db.get(StudentProject,item_id)
    if not obj or obj.student_id!=p.id:raise HTTPException(404,"Project not found.")
    for key,value in payload.model_dump().items():setattr(obj,key,value)
    commit_or_rollback(db);return {"id":obj.id,**payload.model_dump()}

@router.delete("/student/projects/{item_id}",status_code=204)
def delete_project(item_id:int,user:User=Depends(get_current_user),db:Session=Depends(get_db)):
    p=student_profile(user,db);obj=db.get(StudentProject,item_id)
    if not obj or obj.student_id!=p.id:raise HTTPException(404,"Project not found.")
    db.delete(obj);commit_or_rollback(db)

@router.post("/student/resume", status_code=201)
async def upload_resume(file: UploadFile = File(...), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    p=student_profile(user,db)
    if Path(file.filename or "").suffix.lower() != ".pdf" or file.content_type not in ("application/pdf", "application/octet-stream"): raise HTTPException(415,"Only PDF resumes are supported.")
    content=await file.read(MAX_RESUME_BYTES+1)
    if len(content)>MAX_RESUME_BYTES: raise HTTPException(413,"Resume must be 5 MB or smaller.")
    if not content.startswith(b"%PDF-"): raise HTTPException(415,"Uploaded file is not a valid PDF.")
    UPLOAD_DIR.mkdir(parents=True,exist_ok=True); storage=f"{uuid4().hex}.pdf"; (UPLOAD_DIR/storage).write_bytes(content)
    old=db.scalars(select(Resume).where(Resume.student_id==p.id)).all(); old_keys=[item.storage_name for item in old]
    try:
        for item in old: db.delete(item)
        flush_or_rollback(db)
        resume=Resume(student_id=p.id,file_name=Path(file.filename).name[:200],storage_name=storage); db.add(resume); p.resume_filename=resume.file_name
        commit_or_rollback(db)
    except Exception:
        db.rollback(); (UPLOAD_DIR/storage).unlink(missing_ok=True); raise
    for key in old_keys:(UPLOAD_DIR/key).unlink(missing_ok=True)
    db.refresh(resume)
    return {"id":resume.id,"file_name":resume.file_name,"uploaded_at":resume.uploaded_at}

@router.get("/student/resume")
def get_resume(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    p=student_profile(user,db); r=db.scalar(select(Resume).where(Resume.student_id==p.id).order_by(Resume.uploaded_at.desc()))
    if not r: return None
    path = UPLOAD_DIR / r.storage_name
    file_size = path.stat().st_size if path.is_file() else None
    return {"id":r.id,"file_name":r.file_name,"uploaded_at":r.uploaded_at,"file_size":file_size}

@router.get("/student/resume/file")
def download_resume(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    p=student_profile(user,db); r=db.scalar(select(Resume).where(Resume.student_id==p.id).order_by(Resume.uploaded_at.desc()))
    if not r: raise HTTPException(404,"Resume not found.")
    return FileResponse(UPLOAD_DIR/r.storage_name,filename=r.file_name,media_type="application/pdf")

@router.delete("/student/resume",status_code=204)
def delete_resume(user: User = Depends(get_current_user),db: Session=Depends(get_db)):
    p=student_profile(user,db); rows=db.scalars(select(Resume).where(Resume.student_id==p.id)).all()
    keys=[r.storage_name for r in rows]
    for r in rows: db.delete(r)
    p.resume_filename=""; commit_or_rollback(db)
    for key in keys: (UPLOAD_DIR/key).unlink(missing_ok=True)

def opportunity_out(j: JobOpportunity, eligible: bool | None = None):
    return {"id":j.id,"company":j.company_name,"role":j.title,"title":j.title,"location":j.location,"type":j.job_type,"workMode":"On-site","description":j.description,"skills":j.required_skills or [],"eligibility":j.additional_requirements,"min_10th_pct":j.min_10th_pct,"min_12th_pct":j.min_12th_pct,"min_grad_pct":j.min_grad_pct,"salary":j.salary_package,"deadline":j.deadline.isoformat(),"posted_at":j.created_at,"status":j.status,"eligible":eligible,"application_url":j.external_link}

@router.get("/student/opportunities")
def opportunities(search: str="", company: str="", role: str="", location: str="", skill: str="", job_type: str="", user: User=Depends(get_current_user),db: Session=Depends(get_db)):
    p=student_profile(user,db); q=select(JobOpportunity).where(JobOpportunity.status=="Active",JobOpportunity.deadline>=date.today())
    for term, cols in [(search,[JobOpportunity.company_name,JobOpportunity.title,JobOpportunity.description]),(company,[JobOpportunity.company_name]),(role,[JobOpportunity.title]),(location,[JobOpportunity.location]),(job_type,[JobOpportunity.job_type])]:
        if term: q=q.where(or_(*(col.ilike(f"%{term}%") for col in cols)))
    result=[]
    for j in db.scalars(q.order_by(JobOpportunity.deadline)).all():
        if skill and not any(skill.casefold() in item.casefold() for item in (j.required_skills or [])): continue
        eligible=(p.is_eligible and (not j.eligible_courses or p.course in j.eligible_courses) and (j.min_10th_pct is None or p.tenth_pct>=j.min_10th_pct) and (j.min_12th_pct is None or p.twelfth_pct>=j.min_12th_pct) and (j.min_grad_pct is None or p.grad_pct>=j.min_grad_pct))
        result.append(opportunity_out(j,eligible))
    return result

@router.get("/student/opportunities/{opportunity_id}")
def opportunity_detail(opportunity_id:int,user:User=Depends(get_current_user),db:Session=Depends(get_db)):
    p=student_profile(user,db); j=db.get(JobOpportunity,opportunity_id)
    if not j: raise HTTPException(404,"Opportunity not found.")
    eligible=(p.is_eligible and (not j.eligible_courses or p.course in j.eligible_courses) and (j.min_10th_pct is None or p.tenth_pct>=j.min_10th_pct) and (j.min_12th_pct is None or p.twelfth_pct>=j.min_12th_pct) and (j.min_grad_pct is None or p.grad_pct>=j.min_grad_pct))
    return opportunity_out(j,eligible)

@router.get("/student/saved-opportunities")
def saved_opportunities(user:User=Depends(get_current_user),db:Session=Depends(get_db)):
    p=student_profile(user,db)
    return [row.opportunity_id for row in db.scalars(select(SavedOpportunity).where(SavedOpportunity.student_id==p.id)).all()]

@router.post("/student/saved-opportunities/{opportunity_id}",status_code=201)
def save_opportunity(opportunity_id:int,user:User=Depends(get_current_user),db:Session=Depends(get_db)):
    p=student_profile(user,db)
    if not db.get(JobOpportunity,opportunity_id):raise HTTPException(404,"Opportunity not found.")
    existing=db.scalar(select(SavedOpportunity).where(SavedOpportunity.student_id==p.id,SavedOpportunity.opportunity_id==opportunity_id))
    if existing:return {"opportunity_id":opportunity_id,"saved":True}
    db.add(SavedOpportunity(student_id=p.id,opportunity_id=opportunity_id));commit_or_rollback(db);return {"opportunity_id":opportunity_id,"saved":True}

@router.delete("/student/saved-opportunities/{opportunity_id}",status_code=204)
def unsave_opportunity(opportunity_id:int,user:User=Depends(get_current_user),db:Session=Depends(get_db)):
    p=student_profile(user,db);row=db.scalar(select(SavedOpportunity).where(SavedOpportunity.student_id==p.id,SavedOpportunity.opportunity_id==opportunity_id))
    if row:db.delete(row);commit_or_rollback(db)

@router.post("/student/applications",status_code=201)
def apply(payload:ApplicationCreate,user:User=Depends(get_current_user),db:Session=Depends(get_db)):
    p=student_profile(user,db); j=db.get(JobOpportunity,payload.opportunity_id)
    if not j: raise HTTPException(404,"Opportunity not found.")
    if j.status!="Active" or j.deadline<date.today(): raise HTTPException(409,"This opportunity is closed or expired.")
    if db.scalar(select(Application.id).where(Application.student_id==p.id,Application.job_id==j.id)): raise HTTPException(409,"You have already applied to this opportunity.")
    eligible=p.is_eligible and (not j.eligible_courses or p.course in j.eligible_courses) and (j.min_10th_pct is None or p.tenth_pct>=j.min_10th_pct) and (j.min_12th_pct is None or p.twelfth_pct>=j.min_12th_pct) and (j.min_grad_pct is None or p.grad_pct>=j.min_grad_pct)
    if not eligible: raise HTTPException(403,"Your profile does not meet this opportunity's eligibility criteria.")
    a=Application(application_code=f"APP-{datetime.now().year}-{uuid4().hex[:8].upper()}",student_id=p.id,job_id=j.id,status="Applied")
    db.add(a)
    try:
        flush_or_rollback(db); db.add(ApplicationStatusHistory(application_id=a.id,status="Applied",remarks="Application submitted by student.",changed_by=user.id)); db.add(Notification(user_id=user.id,title="Application submitted",message=f"Your application for {j.title} at {j.company_name} was submitted.",category="Application Updates",action_label="View Application",action_target=f"student-application-details.html?applicationId={a.application_code}")); commit_or_rollback(db)
    except IntegrityError:
        db.rollback(); raise HTTPException(409,"You have already applied to this opportunity.")
    db.refresh(a); return application_out(a)

STUDENT_STATUS = {"Under Review":"Assessment", "Shortlisted":"Interview", "Selected":"Offer"}
def student_status(value: str) -> str:
    return STUDENT_STATUS.get(value, value)

def application_out(a:Application):
    history=[]; previous=""
    # Use a stable chronological order even when MySQL DATETIME values tie.
    ordered_history = Session.object_session(a).scalars(
        select(ApplicationStatusHistory)
        .where(ApplicationStatusHistory.application_id == a.id)
        .order_by(ApplicationStatusHistory.created_at.asc(), ApplicationStatusHistory.id.asc())
    ).all()
    for item in ordered_history:
        history.append({"previous_status":student_status(previous) if previous else "", "status":student_status(item.status), "remarks":item.remarks,"created_at":item.created_at})
        previous=item.status
    return {"id":a.id,"application_id":a.application_code,"opportunity_id":a.job_id,"company":a.job.company_name,"job_title":a.job.title,"job_type":a.job.job_type,"location":a.job.location,"salary":a.job.salary_package,"status":student_status(a.status),"source_status":a.status,"applied_at":a.applied_at,"updated_at":a.updated_at,"history":history}

@router.get("/student/applications")
def list_applications(user:User=Depends(get_current_user),db:Session=Depends(get_db)):
    p=student_profile(user,db); return [application_out(a) for a in db.scalars(select(Application).where(Application.student_id==p.id).order_by(Application.applied_at.desc())).all()]

@router.get("/student/applications/{application_id}")
def get_application(application_id:int,user:User=Depends(get_current_user),db:Session=Depends(get_db)):
    p=student_profile(user,db); a=db.get(Application,application_id)
    if not a or a.student_id!=p.id: raise HTTPException(404,"Application not found.")
    return application_out(a)

@router.patch("/student/applications/{application_id}/withdraw")
def withdraw(application_id:int,user:User=Depends(get_current_user),db:Session=Depends(get_db)):
    p=student_profile(user,db); a=db.get(Application,application_id)
    if not a or a.student_id!=p.id: raise HTTPException(404,"Application not found.")
    if a.status not in {"Applied", "Under Review", "Assessment"}: raise HTTPException(409,"This application can no longer be withdrawn.")
    a.status="Withdrawn"; db.add(ApplicationStatusHistory(application_id=a.id,status="Withdrawn",remarks="Withdrawn by student.",changed_by=user.id)); commit_or_rollback(db); return application_out(a)

@router.get("/student/notifications")
def notifications(user:User=Depends(get_current_user),unread_only:bool=False,db:Session=Depends(get_db)):
    student_profile(user,db)
    q=select(Notification).where(Notification.user_id==user.id)
    if unread_only:q=q.where(Notification.is_read.is_(False))
    return [{"id":n.id,"title":n.title,"message":n.message,"category":n.category,"action_label":n.action_label,"action_target":n.action_target,"is_read":n.is_read,"created_at":n.created_at} for n in db.scalars(q.order_by(Notification.created_at.desc())).all()]

@router.get("/student/notifications/unread-count")
def unread_count(user:User=Depends(get_current_user),db:Session=Depends(get_db)):
    student_profile(user,db)
    return {"count":db.scalar(select(func.count(Notification.id)).where(Notification.user_id==user.id,Notification.is_read.is_(False))) or 0}

@router.patch("/student/notifications/{notification_id}/read")
def mark_read(notification_id:int,user:User=Depends(get_current_user),db:Session=Depends(get_db)):
    student_profile(user,db)
    n=db.get(Notification,notification_id)
    if not n or n.user_id!=user.id:raise HTTPException(404,"Notification not found.")
    n.is_read=True;commit_or_rollback(db);return {"id":n.id,"is_read":True}

@router.post("/student/notifications/read-all")
def mark_all(user:User=Depends(get_current_user),db:Session=Depends(get_db)):
    student_profile(user,db)
    db.query(Notification).filter(Notification.user_id==user.id,Notification.is_read.is_(False)).update({"is_read":True});commit_or_rollback(db);return {"message":"Notifications marked read."}

@router.get("/student/dashboard")
def dashboard(user:User=Depends(get_current_user),db:Session=Depends(get_db)):
    p=student_profile(user,db); apps=db.scalars(select(Application).where(Application.student_id==p.id).order_by(Application.applied_at.desc())).all(); notes=db.scalars(select(Notification).where(Notification.user_id==user.id).order_by(Notification.created_at.desc()).limit(5)).all()
    mapped_statuses = [student_status(a.status) for a in apps]
    return {"total_applications":len(apps),"under_review":sum(s=="Assessment" for s in mapped_statuses),"interviews":sum(s=="Interview" for s in mapped_statuses),"offers":sum(s=="Offer" for s in mapped_statuses),"recent_applications":[application_out(a) for a in apps[:5]],"recent_notifications":[{"id":n.id,"title":n.title,"message":n.message,"is_read":n.is_read,"created_at":n.created_at} for n in notes],"upcoming_deadlines":[opportunity_out(j) for j in db.scalars(select(JobOpportunity).where(JobOpportunity.status=="Active",JobOpportunity.deadline>=date.today()).order_by(JobOpportunity.deadline).limit(5)).all()]}

@router.put("/student/settings/password")
def change_password(payload:PasswordChange,user:User=Depends(get_current_user),db:Session=Depends(get_db)):
    student_profile(user,db)
    if not verify_password(payload.current_password,user.password_hash):raise HTTPException(400,"Current password is incorrect.")
    user.password_hash=hash_password(payload.new_password);commit_or_rollback(db);return {"message":"Password updated."}

@router.get("/student/settings")
def get_settings(user:User=Depends(get_current_user),db:Session=Depends(get_db)):
    p=student_profile(user,db)
    return {"id":user.id,"name":user.name,"email":user.email,"contact_number":user.contact_number,
            "course":p.course,"account_status":"active" if user.is_active else "inactive","created_at":user.created_at,
            "notification_preferences":student_preferences(user.notification_preferences)}

@router.put("/student/settings/preferences")
def update_settings_preferences(payload:PreferencesPayload,user:User=Depends(get_current_user),db:Session=Depends(get_db)):
    student_profile(user,db)
    current=dict(user.notification_preferences or {})
    for frontend_key, (canonical_key, _) in STUDENT_PREFERENCE_KEYS.items():
        if frontend_key in payload.preferences:
            value = payload.preferences[frontend_key]
        elif canonical_key in payload.preferences:
            value = payload.preferences[canonical_key]
        else:
            continue
        if not isinstance(value, bool):
            raise HTTPException(422, f"Preference '{frontend_key}' must be a boolean.")
        current[canonical_key] = value
    user.notification_preferences=current;commit_or_rollback(db);return {"preferences":student_preferences(current)}

@router.put("/student/settings/profile")
def update_settings_profile(payload:ProfileUpdate,user:User=Depends(get_current_user),db:Session=Depends(get_db)):
    return update_profile(payload,user,db)

@router.delete("/student/account",status_code=204)
def delete_account(user:User=Depends(get_current_user),db:Session=Depends(get_db)):
    if user.role!="student":raise HTTPException(403,"Student access is required.")
    # Preserve shared applications and status history. Physical deletion would
    # cascade the student's applications and their audit trail, while history
    # rows may also reference this user through changed_by.
    user.is_active = False
    user.deletion_requested = True
    commit_or_rollback(db)
