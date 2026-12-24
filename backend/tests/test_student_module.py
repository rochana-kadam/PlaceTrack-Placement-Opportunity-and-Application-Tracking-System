from datetime import date, datetime, timedelta, timezone
from io import BytesIO
import struct
import zlib

import pytest
from sqlalchemy import func, select

from app.models import Application, ApplicationStatusHistory, Company, Notification, StudentAcademicDetails, StudentProfile, StudentSkill, User
from app.models.student_assets import Certification, SavedOpportunity, StudentProject
from app.core.security import hash_password
from app.routers import student as student_router
from tests.conftest import login_headers

@pytest.fixture(autouse=True)
def isolate_upload_dirs(tmp_path, monkeypatch):
    monkeypatch.setattr(student_router, "UPLOAD_DIR", tmp_path / "resumes")
    monkeypatch.setattr(student_router, "PHOTO_DIR", tmp_path / "profile-photos")
    monkeypatch.setattr(student_router, "CERTIFICATE_DIR", tmp_path / "certificates")

STUDENT_EMAIL = "rahul.sharma@example.com"
STUDENT_PASSWORD = "Student@123"

def auth(client):
    return login_headers(client, STUDENT_EMAIL, STUDENT_PASSWORD)

def create_opportunity(db, course="MCA"):
    company = db.scalar(select(Company).where(Company.name == "TechNova Solutions"))
    opportunity = __import__("app.models", fromlist=["JobOpportunity"]).JobOpportunity(
        company_id=company.id, company_name=company.name, title="Student test engineer", description="Test role",
        job_type="Full-time", location="Pune", salary_package="6 LPA", deadline=date.today()+timedelta(days=12),
        status="Active", min_10th_pct=50, min_12th_pct=50, min_grad_pct=50, eligible_courses=[course], required_skills=["Python"])
    db.add(opportunity); db.commit(); db.refresh(opportunity)
    return opportunity

def test_student_auth_registration_and_protected_role(client):
    assert client.get("/api/v1/student/profile").status_code == 401
    response = client.post("/api/v1/auth/register", json={"fullName":"Test Student","collegeEmail":"new.student@example.edu","contactNumber":"9876543210","studentId":"TEST-NEW-1","course":"MCA","academicYear":"2026","division":"A","department":"IT","password":"StrongPassword1"})
    assert response.status_code == 201
    assert response.json()["user"]["role"] == "student"
    assert client.post("/api/v1/auth/register", json={"fullName":"Test Student","collegeEmail":"new.student@example.edu","contactNumber":"9876543210","studentId":"TEST-NEW-2","course":"MCA","academicYear":"2026","password":"StrongPassword1"}).status_code == 409

def test_tpo_and_coordinator_are_rejected_by_student_routes(client, db_session):
    coordinator=User(name="Coordinator Test",email="coordinator.test@example.edu",password_hash=hash_password("CoordinatorPass123"),role="coordinator")
    db_session.add(coordinator);db_session.commit()
    for email,password in [("alex.johnson@example.com","Admin@123"),("coordinator.test@example.edu","CoordinatorPass123")]:
        headers=login_headers(client,email,password)
        assert client.get("/api/v1/student/profile",headers=headers).status_code==403
        assert client.get("/api/v1/student/settings",headers=headers).status_code==403
        if email.startswith("coordinator."):
            assert client.get("/api/v1/tpo/dashboard",headers=headers).status_code==403

def test_profile_and_academic_persist(client, db_session):
    headers = auth(client)
    response = client.put("/api/v1/student/profile", headers=headers, json={"full_name":"Rahul S","city":"Pune","linkedin_url":"https://linkedin.com/in/rahul"})
    assert response.status_code == 200
    assert response.json()["full_name"] == "Rahul S"
    details = {"tenthInstitution":"School A","tenthBoard":"CBSE","tenthPercentage":"91%","twelfthInstitution":"College B","twelfthPercentage":"88%","graduationScore":"8.4/10","currentCourse":"MCA","currentYear":"2026","currentActiveBacklogs":"0"}
    response = client.put("/api/v1/student/academics", headers=headers, json={"details":details})
    assert response.status_code == 200 and response.json()["details"] == details
    stored = db_session.scalar(select(StudentAcademicDetails).join(StudentProfile).where(StudentProfile.student_code=="STU2026001"))
    assert stored.details["tenthBoard"] == "CBSE"
    assert stored.student.tenth_pct == 91
    assert stored.student.grad_pct == 84
    profile_data = client.get("/api/v1/student/profile", headers=headers).json()
    assert "division" in profile_data and "department" in profile_data
    bare_cgpa = dict(details, graduationScore="8.7", currentActiveBacklogs="0")
    assert client.put("/api/v1/student/academics", headers=headers, json={"details": bare_cgpa}).status_code == 200
    db_session.refresh(stored.student)
    assert stored.student.grad_pct == 87
    bad_backlogs = dict(details, currentActiveBacklogs="abc")
    assert client.put("/api/v1/student/academics", headers=headers, json={"details": bad_backlogs}).status_code == 422
    bad_pct = dict(details, tenthPercentage="105%")
    assert client.put("/api/v1/student/academics", headers=headers, json={"details": bad_pct}).status_code == 422
    other=login_headers(client,"priya.patil@example.com",STUDENT_PASSWORD)
    assert client.get("/api/v1/student/profile",headers=other).json()["student_id"]=="STU2026002"

def test_skills_certifications_and_projects_are_owned_and_persisted(client, db_session):
    headers = auth(client)
    response = client.put("/api/v1/student/skills", headers=headers, json={"category":"technicalSkills","items":["Python","SQL"]})
    assert response.status_code == 200
    assert {item["name"] for item in response.json()} >= {"Python","SQL"}
    assert db_session.scalar(select(StudentSkill).where(StudentSkill.skill_name=="Python")).category == "technicalSkills"
    cert = client.post("/api/v1/student/certifications", headers=headers, json={"name":"Cloud Basics","issuer":"Example Org","credential_url":"https://example.org/credential"})
    assert cert.status_code == 201
    assert client.get("/api/v1/student/certifications", headers=headers).json()[0]["name"] == "Cloud Basics"
    assert client.put(f"/api/v1/student/certifications/{cert.json()['id']}", headers=headers, json={"name":"Cloud Basics 2","issuer":"Example Org"}).status_code == 200
    assert client.delete(f"/api/v1/student/certifications/{cert.json()['id']}", headers=headers).status_code == 204
    project = client.post("/api/v1/student/projects", headers=headers, json={"name":"Tracker","technologies":"FastAPI, MySQL"})
    assert project.status_code == 201
    assert client.get("/api/v1/student/projects", headers=headers).json()[0]["name"] == "Tracker"
    assert db_session.scalar(select(Certification)) is None
    assert db_session.scalar(select(StudentProject)).name == "Tracker"
    project_update=client.put(f"/api/v1/student/projects/{project.json()['id']}",headers=headers,json={"name":"Tracker v2","technologies":"FastAPI"})
    assert project_update.status_code==200 and project_update.json()["name"]=="Tracker v2"
    assert client.delete(f"/api/v1/student/projects/{project.json()['id']}",headers=headers).status_code==204
    skill=client.post("/api/v1/student/skills",headers=headers,json={"name":"Docker","category":"technicalSkills"})
    assert skill.status_code==201
    assert client.delete(f"/api/v1/student/skills/{skill.json()['id']}",headers=headers).status_code==204
    other=login_headers(client,"priya.patil@example.com",STUDENT_PASSWORD)
    assert client.get("/api/v1/student/certifications",headers=other).json()==[]
    assert client.get("/api/v1/student/projects",headers=other).json()==[]

def test_resume_upload_replace_download_delete(client):
    headers = auth(client)
    pdf = b"%PDF-1.4\nstudent resume"
    response = client.post("/api/v1/student/resume", headers=headers, files={"file":("resume.pdf",BytesIO(pdf),"application/pdf")})
    assert response.status_code == 201
    assert client.get("/api/v1/student/resume/file", headers=headers).content == pdf
    replacement=b"%PDF-1.5\nreplacement resume"
    assert client.post("/api/v1/student/resume",headers=headers,files={"file":("new.pdf",BytesIO(replacement),"application/pdf")}).status_code==201
    assert client.get("/api/v1/student/resume/file",headers=headers).content==replacement
    assert client.post("/api/v1/student/resume", headers=headers, files={"file":("resume.txt",BytesIO(b"bad"),"text/plain")}).status_code == 415
    assert client.post("/api/v1/student/resume", headers=headers, files={"file":("large.pdf",BytesIO(b"%PDF-"+b"x"*(5*1024*1024)),"application/pdf")}).status_code == 413
    assert client.delete("/api/v1/student/resume", headers=headers).status_code == 204
    assert client.get("/api/v1/student/resume").status_code == 401

def test_resume_file_is_scoped_to_owner(client):
    owner=auth(client)
    assert client.post("/api/v1/student/resume",headers=owner,files={"file":("owned.pdf",BytesIO(b"%PDF-1.4\nowned"),"application/pdf")}).status_code==201
    other=login_headers(client,"priya.patil@example.com",STUDENT_PASSWORD)
    assert client.get("/api/v1/student/resume/file",headers=other).status_code==404

def test_profile_photo_is_private_and_replaceable(client):
    headers=auth(client)
    def chunk(kind,data):return struct.pack(">I",len(data))+kind+data+struct.pack(">I",zlib.crc32(kind+data)&0xffffffff)
    png=b"\x89PNG\r\n\x1a\n"+chunk(b"IHDR",struct.pack(">2I5B",1,1,8,2,0,0,0))+chunk(b"IDAT",zlib.compress(b"\x00\xff\x00\x00"))+chunk(b"IEND",b"")
    response=client.post("/api/v1/student/profile/photo",headers=headers,files={"file":("profile.png",BytesIO(png),"image/png")})
    assert response.status_code==201
    assert client.get("/api/v1/student/profile/photo",headers=headers).content==png
    other=login_headers(client,"priya.patil@example.com",STUDENT_PASSWORD)
    assert client.get("/api/v1/student/profile/photo",headers=other).status_code==404
    assert client.post("/api/v1/student/profile/photo",headers=headers,files={"file":("bad.png",BytesIO(b"not an image"),"image/png")}).status_code==415

def test_opportunities_applications_history_notifications_and_dashboard(client, db_session):
    headers = auth(client); job = create_opportunity(db_session)
    assert any(row["id"] == job.id for row in client.get("/api/v1/student/opportunities?company=TechNova&skill=Python",headers=headers).json())
    assert client.get("/api/v1/student/opportunities?company=does-not-exist",headers=headers).json() == []
    applied = client.post("/api/v1/student/applications",headers=headers,json={"opportunity_id":job.id})
    assert applied.status_code == 201 and applied.json()["status"] == "Applied"
    assert applied.json()["history"][0]["status"] == "Applied"
    assert client.post("/api/v1/student/applications",headers=headers,json={"opportunity_id":job.id}).status_code == 409
    app_id=applied.json()["id"]
    assert client.get(f"/api/v1/student/applications/{app_id}",headers=headers).json()["application_id"] == applied.json()["application_id"]
    other = login_headers(client,"priya.patil@example.com",STUDENT_PASSWORD)
    assert client.get(f"/api/v1/student/applications/{app_id}",headers=other).status_code == 404
    assert client.patch(f"/api/v1/student/applications/{app_id}/withdraw",headers=headers).json()["status"] == "Withdrawn"
    notification=db_session.scalar(select(Notification).where(Notification.user_id==1))
    assert client.get("/api/v1/student/notifications/unread-count",headers=headers).json()["count"] >= 1
    unread=client.get("/api/v1/student/notifications?unread_only=true",headers=headers).json()
    assert unread
    assert client.patch(f"/api/v1/student/notifications/{unread[0]['id']}/read",headers=headers).status_code == 200
    assert client.post("/api/v1/student/notifications/read-all",headers=headers).status_code == 200
    dashboard=client.get("/api/v1/student/dashboard",headers=headers).json()
    assert dashboard["total_applications"] >= 1 and dashboard["recent_applications"]
    assert "upcoming_deadlines" in dashboard and "recent_notifications" in dashboard
    assert client.post(f"/api/v1/student/saved-opportunities/{job.id}",headers=headers).status_code==201
    assert job.id in client.get("/api/v1/student/saved-opportunities",headers=headers).json()
    assert client.delete(f"/api/v1/student/saved-opportunities/{job.id}",headers=headers).status_code==204
    assert db_session.scalar(select(SavedOpportunity)) is None

def test_dashboard_counts_all_mapped_tpo_stage_values(client, db_session):
    student=auth(client);staff=login_headers(client,"alex.johnson@example.com","Admin@123")
    baseline=client.get("/api/v1/student/dashboard",headers=student).json()
    for idx,raw_status in enumerate(("Under Review","Shortlisted","Selected")):
        job=create_opportunity(db_session)
        job.title=f"Status mapping role {idx}"
        db_session.commit()
        applied=client.post("/api/v1/student/applications",headers=student,json={"opportunity_id":job.id})
        assert applied.status_code==201
        changed=client.patch(f"/api/v1/tpo/applications/{applied.json()['id']}/status",headers=staff,json={"status":raw_status,"remarks":"Student metrics check"})
        assert changed.status_code==200
    dashboard=client.get("/api/v1/student/dashboard",headers=student).json()
    assert dashboard["under_review"]==baseline["under_review"]+1
    assert dashboard["interviews"]==baseline["interviews"]+1
    assert dashboard["offers"]==baseline["offers"]+1

def test_under_review_withdrawal_and_later_stage_rejection(client, db_session):
    student=auth(client);staff=login_headers(client,"alex.johnson@example.com","Admin@123")
    first=client.post("/api/v1/student/applications",headers=student,json={"opportunity_id":create_opportunity(db_session).id}).json()
    changed=client.patch(f"/api/v1/tpo/applications/{first['id']}/status",headers=staff,json={"status":"Under Review"})
    assert changed.status_code==200 and changed.json()["status"]=="Under Review"
    withdrawn=client.patch(f"/api/v1/student/applications/{first['id']}/withdraw",headers=student)
    assert withdrawn.status_code==200 and withdrawn.json()["source_status"]=="Withdrawn"

    second=client.post("/api/v1/student/applications",headers=student,json={"opportunity_id":create_opportunity(db_session).id}).json()
    changed=client.patch(f"/api/v1/tpo/applications/{second['id']}/status",headers=staff,json={"status":"Interview"})
    assert changed.status_code==200
    assert client.patch(f"/api/v1/student/applications/{second['id']}/withdraw",headers=student).status_code==409

def test_student_application_history_order_is_stable_for_equal_timestamps(client, db_session):
    student=auth(client);job=create_opportunity(db_session)
    application=client.post("/api/v1/student/applications",headers=student,json={"opportunity_id":job.id}).json()
    app_row=db_session.get(Application,application["id"])
    created=datetime(2026,12,22,12,0,tzinfo=timezone.utc)
    app_row.history.extend([
        ApplicationStatusHistory(status="Interview",remarks="later id",created_at=created),
        ApplicationStatusHistory(status="Assessment",remarks="earlier id",created_at=created),
    ])
    db_session.commit()
    details=client.get(f"/api/v1/student/applications/{application['id']}",headers=student).json()
    tied=[entry["status"] for entry in details["history"] if entry["remarks"] in {"later id","earlier id"}]
    assert tied==["Interview","Assessment"]

def test_student_status_mapping_and_staff_status_protection(client, db_session):
    headers=auth(client);job=create_opportunity(db_session)
    application=client.post("/api/v1/student/applications",headers=headers,json={"opportunity_id":job.id}).json()
    assert client.patch(f"/api/v1/student/applications/{application['id']}/status",headers=headers,json={"status":"Selected"}).status_code==404
    staff=login_headers(client,"alex.johnson@example.com","Admin@123")
    assert client.get("/api/v1/student/settings",headers=staff).status_code==403
    response=client.patch(f"/api/v1/tpo/applications/{application['id']}/status",headers=staff,json={"status":"Selected","remarks":"Offer approved"})
    assert response.status_code==200
    student_view=client.get(f"/api/v1/student/applications/{application['id']}",headers=headers).json()
    assert student_view["status"]=="Offer" and student_view["source_status"]=="Selected"
    assert student_view["history"][-1]["status"]=="Offer"
    notifications=client.get("/api/v1/student/notifications",headers=headers).json()
    assert any(item["title"]=="Application status updated" and application["application_id"] in item["action_target"] for item in notifications)

def test_settings_password_and_account_delete(client, db_session):
    headers=auth(client)
    account=client.get("/api/v1/student/settings",headers=headers).json()
    assert account["email"] == STUDENT_EMAIL and "password_hash" not in account
    assert client.put("/api/v1/student/settings/password",headers=headers,json={"current_password":"wrong","new_password":"NewStrongPass123"}).status_code == 400
    assert client.put("/api/v1/student/settings/password",headers=headers,json={"current_password":STUDENT_PASSWORD,"new_password":"NewStrongPass123"}).status_code == 200
    assert client.post("/api/v1/auth/login",json={"email":STUDENT_EMAIL,"password":"NewStrongPass123"}).status_code == 200
    prefs=client.put("/api/v1/student/settings/preferences",headers=headers,json={"preferences":{"applicationStatusUpdates":False}})
    assert prefs.status_code==200 and prefs.json()["preferences"]["applicationStatusUpdates"] is False
    from app.models import Application, ApplicationStatusHistory, StudentProfile, User
    student_user=db_session.scalar(select(User).where(User.email==STUDENT_EMAIL))
    student_profile=db_session.scalar(select(StudentProfile).where(StudentProfile.user_id==student_user.id))
    applications_before=db_session.scalar(select(func.count(Application.id)).where(Application.student_id==student_profile.id))
    history_before=db_session.scalar(select(func.count(ApplicationStatusHistory.id)).join(Application).where(Application.student_id==student_profile.id))
    response=client.delete("/api/v1/student/account",headers=headers)
    assert response.status_code == 204
    assert client.get("/api/v1/student/profile",headers=headers).status_code == 401
    db_session.refresh(student_user)
    assert student_user.is_active is False and student_user.deletion_requested is True
    assert db_session.get(StudentProfile, student_profile.id) is not None
    assert db_session.scalar(select(func.count(Application.id)).where(Application.student_id==student_profile.id)) == applications_before
    assert db_session.scalar(select(func.count(ApplicationStatusHistory.id)).join(Application).where(Application.student_id==student_profile.id)) == history_before

def test_student_notification_preferences_defaults_mapping_and_unknown_key_preservation(client, db_session):
    headers=auth(client)
    user=db_session.scalar(select(User).where(User.email==STUDENT_EMAIL))
    user.notification_preferences={"coordinator_status_updates":True,"new_opportunity_activity":False,"upcoming_deadlines":True,"tpo_only_extension":"keep-me"}
    db_session.commit()

    initial=client.get("/api/v1/student/settings",headers=headers).json()["notification_preferences"]
    assert initial["applicationStatusUpdates"] is True
    assert initial["interviewAssessmentReminders"] is True
    assert initial["newPlacementOpportunities"] is False
    assert initial["importantDeadlineReminders"] is True
    assert initial["tpo_only_extension"]=="keep-me"

    updated=client.put("/api/v1/student/settings/preferences",headers=headers,json={"preferences":{"applicationStatusUpdates":False,"interviewAssessmentReminders":False,"newPlacementOpportunities":True,"importantDeadlineReminders":False}})
    assert updated.status_code==200
    assert updated.json()["preferences"]["applicationStatusUpdates"] is False
    assert updated.json()["preferences"]["interviewAssessmentReminders"] is False
    assert updated.json()["preferences"]["newPlacementOpportunities"] is True
    assert updated.json()["preferences"]["importantDeadlineReminders"] is False
    assert updated.json()["preferences"]["tpo_only_extension"]=="keep-me"

    db_session.expire(user)
    stored=client.get("/api/v1/student/settings",headers=headers).json()["notification_preferences"]
    assert stored["coordinator_status_updates"] is False
    assert stored["interview_assessment_reminders"] is False
    assert stored["new_opportunity_activity"] is True
    assert stored["upcoming_deadlines"] is False
    assert stored["applicationStatusUpdates"] is False
    assert stored["tpo_only_extension"]=="keep-me"

    user.notification_preferences={"unrelated_key":"retained"}
    db_session.commit()
    missing=client.get("/api/v1/student/settings",headers=headers).json()["notification_preferences"]
    assert [missing[key] for key in ("applicationStatusUpdates","interviewAssessmentReminders","newPlacementOpportunities","importantDeadlineReminders")] == [True,True,False,True]
    assert missing["unrelated_key"]=="retained"


def test_backlog_eligibility_matches_tpo_and_student_interviews_support_bridge(client, db_session):
    headers = auth(client)
    job = create_opportunity(db_session)
    student_prof = db_session.scalar(select(StudentProfile).where(StudentProfile.student_code == "STU2026001"))
    student_prof.backlogs = 1
    db_session.commit()

    opp = client.get(f"/api/v1/student/opportunities/{job.id}", headers=headers)
    assert opp.status_code == 200 and opp.json()["eligible"] is False
    assert client.post("/api/v1/student/applications", headers=headers, json={"opportunity_id": job.id}).status_code == 403

    student_prof.backlogs = 0
    db_session.commit()

    interviews = client.get("/api/v1/student/interviews", headers=headers)
    assert interviews.status_code == 200 and isinstance(interviews.json(), list)

    created = client.post(
        "/api/v1/student/support",
        headers=headers,
        json={"subject": "Interview timing help", "category": "Interview Issues", "priority": "High", "description": "Need clarification on reporting time."},
    )
    assert created.status_code == 201
    ticket_id = created.json()["id"]
    ticket_code = created.json()["ticket_code"]

    reply = client.post(
        f"/api/v1/student/support/{ticket_id}/messages",
        headers=headers,
        json={"message": "Following up with my roll number STU2026001."},
    )
    assert reply.status_code == 201 and len(reply.json()["messages"]) == 2

    coord_headers = login_headers(client, "coordinator@placetrack.edu", "Coord@123")
    coord_tickets = client.get("/api/v1/coordinator/support", headers=coord_headers).json()["items"]
    assert any(t["ticket_id"] == ticket_code for t in coord_tickets)


def test_reapply_after_withdrawal_reuses_application_and_appends_history(client, db_session):
    headers = auth(client)
    job = create_opportunity(db_session)

    applied = client.post("/api/v1/student/applications", headers=headers, json={"opportunity_id": job.id})
    assert applied.status_code == 201
    app_id = applied.json()["id"]
    app_code = applied.json()["application_id"]

    # Duplicate active application is still rejected
    dup = client.post("/api/v1/student/applications", headers=headers, json={"opportunity_id": job.id})
    assert dup.status_code == 409

    # Withdraw
    withdrawn = client.patch(f"/api/v1/student/applications/{app_id}/withdraw", headers=headers)
    assert withdrawn.status_code == 200 and withdrawn.json()["status"] == "Withdrawn"

    # Re-apply succeeds, reuses same row/code, sets Applied, appends history
    reapplied = client.post("/api/v1/student/applications", headers=headers, json={"opportunity_id": job.id})
    assert reapplied.status_code == 201
    body = reapplied.json()
    assert body["id"] == app_id
    assert body["application_id"] == app_code
    assert body["status"] == "Applied"
    assert [h["status"] for h in body["history"]] == ["Applied", "Withdrawn", "Applied"]
    assert "updated profile" in body["history"][-1]["remarks"].lower()

    # Duplicate active application after re-apply is rejected again
    dup2 = client.post("/api/v1/student/applications", headers=headers, json={"opportunity_id": job.id})
    assert dup2.status_code == 409
