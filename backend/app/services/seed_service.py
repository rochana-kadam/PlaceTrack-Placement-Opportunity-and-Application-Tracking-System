from datetime import date, datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.application import Application, ApplicationStatusHistory
from app.models.company import Company
from app.models.coordinator_assets import (
    CoordinatorInterview,
    CoordinatorInterviewHistory,
    CoordinatorOpportunityAssignment,
    SupportTicket,
    SupportTicketHistory,
    SupportTicketMessage,
)
from app.models.drive import CampusDrive
from app.models.job import JobOpportunity
from app.models.notification import Notification
from app.models.student_profile import StudentProfile
from app.models.user import User


def seed_initial_data(db: Session) -> None:
    """Populate realistic PlaceTrack demo data idempotently when the database is empty."""
    existing_users = db.scalar(select(func.count(User.id))) or 0
    if existing_users > 0:
        return

    tpo_pw = hash_password("Admin@123")
    tpo_alex = User(
        name="Alex Johnson",
        email="alex.johnson@example.com",
        password_hash=tpo_pw,
        role="tpo",
        contact_number="+91 98765 43210",
        institution="PlaceTrack College",
    )
    tpo_abhilasha = User(
        name="Abhilasha Dhokade",
        email="abhilasha@placetrack.edu",
        password_hash=tpo_pw,
        role="tpo",
        contact_number="+91 98765 43211",
        institution="IMCC Pune",
    )
    coord_pw = hash_password("Coord@123")
    coord_nisha = User(
        name="Nisha Patil",
        email="coordinator@placetrack.edu",
        password_hash=coord_pw,
        role="coordinator",
        contact_number="+91 98765 43212",
        institution="IMCC Placement Cell",
    )
    db.add_all([tpo_alex, tpo_abhilasha, coord_nisha])
    db.flush()

    student_specs = [
        ("Rahul Sharma", "rahul.sharma@example.com", "STU2026001", "MCA", 85.0, 78.0, 82.0, 0, ["Python", "Java", "SQL", "HTML", "CSS", "JavaScript"], "Not Placed", None, None, True, "2026–2027"),
        ("Priya Patil", "priya.patil@example.com", "STU2026002", "MCA", 90.0, 86.0, 88.0, 0, ["Python", "SQL", "Power BI"], "Placed", "ABC Technologies", "Nov", True, "2026–2027"),
        ("Arjun Mehta", "arjun.mehta@example.com", "STU2026003", "BCA", 79.0, 74.0, 76.0, 0, ["React", "JavaScript", "Tailwind CSS"], "—", None, None, True, "2026–2027"),
        ("Neha Joshi", "neha.joshi@example.com", "STU2026004", "MCA", 88.0, 82.0, 84.0, 0, ["Java", "Spring Boot", "MySQL"], "Placed", "Infosys", "Dec", True, "2026–2027"),
        ("Sneha Kulkarni", "sneha.kulkarni@example.com", "STU2026005", "BBA(CA)", 81.0, 77.0, 79.0, 0, ["Python", "Django", "PostgreSQL"], "Not Placed", None, None, True, "2026–2027"),
        ("Rohan Deshmukh", "rohan.deshmukh@example.com", "STU2026006", "MCA", 83.0, 80.0, 81.0, 0, ["Python", "FastAPI", "React"], "Placed", "TechNova Solutions", "Oct", True, "2026–2027"),
        ("Ananya Nair", "ananya.nair@example.com", "STU2026007", "BCA", 86.0, 84.0, 85.0, 0, ["JavaScript", "Node.js", "MongoDB"], "Placed", "CloudWorks", "Sep", True, "2026–2027"),
        ("Karan Verma", "karan.verma@example.com", "STU2026008", "BBA(CA)", 72.0, 68.0, 71.0, 1, ["HTML", "CSS", "SQL"], "Placed", "NextGen Labs", "Aug", False, "2026–2027"),
        ("Meera Iyer", "meera.iyer@example.com", "STU2026009", "MCA", 91.0, 89.0, 87.0, 0, ["Python", "Data Science", "SQL"], "Placed", "TechNova Solutions", "Nov", True, "2026–2027"),
        ("Vikram Rao", "vikram.rao@example.com", "STU2026010", "BCA", 77.0, 75.0, 78.0, 0, ["Java", "SQL", "REST APIs"], "Not Placed", None, None, True, "2026–2027"),
        ("Siddharth Kale", "siddharth.kale@example.com", "STU2025001", "MCA", 87.0, 83.0, 86.0, 0, ["Java", "Spring Boot", "SQL"], "Placed", "Infosys", "Dec", True, "2025–2026"),
        ("Pooja Sawant", "pooja.sawant@example.com", "STU2025002", "BCA", 84.0, 80.0, 82.0, 0, ["Python", "React", "SQL"], "Placed", "TechNova Solutions", "Nov", True, "2025–2026"),
        ("Omkar Shinde", "omkar.shinde@example.com", "STU2025003", "BBA(CA)", 75.0, 71.0, 73.0, 0, ["HTML", "CSS", "SQL"], "Not Placed", None, None, True, "2025–2026"),
        ("Tanvi Gokhale", "tanvi.gokhale@example.com", "STU2024001", "MCA", 89.0, 85.0, 87.0, 0, ["Python", "Django", "SQL"], "Placed", "CloudWorks", "Oct", True, "2024–2025"),
        ("Aditya Kulkarni", "aditya.kulkarni@example.com", "STU2024002", "BCA", 82.0, 79.0, 80.0, 0, ["JavaScript", "Node.js", "SQL"], "Placed", "ABC Technologies", "Nov", True, "2024–2025"),
        ("Riya Chavan", "riya.chavan@example.com", "STU2023001", "MCA", 88.0, 84.0, 85.0, 0, ["Python", "Selenium", "SQL"], "Placed", "FinEdge Systems", "Sep", True, "2023–2024"),
        ("Harshvardhan More", "harsh.more@example.com", "STU2023002", "BCA", 81.0, 76.0, 79.0, 0, ["Java", "SQL", "HTML"], "Placed", "Infosys", "Dec", True, "2023–2024"),
    ]

    student_profiles: list[StudentProfile] = []
    student_pw = hash_password("Student@123")
    for idx, spec in enumerate(student_specs, start=1):
        name, email, code, course, p10, p12, pgrad, backlogs, skills, pstatus, pcomp, pmonth, eligible, ac_year = spec
        u = User(
            name=name,
            email=email,
            password_hash=student_pw,
            role="student",
            contact_number=f"+91 98765 432{10 + idx:02d}",
            institution="PlaceTrack College",
        )
        db.add(u)
        db.flush()
        prof = StudentProfile(
            user_id=u.id,
            student_code=code,
            course=course,
            academic_year=ac_year,
            current_semester="Semester 1",
            tenth_school="ABC School",
            tenth_pct=p10,
            twelfth_college="XYZ Junior College",
            twelfth_pct=p12,
            grad_college="ABC College",
            grad_pct=pgrad,
            backlogs=backlogs,
            skills=skills,
            resume_filename=f"{name.replace(' ', '_')}_Resume.pdf",
            is_eligible=eligible,
            placement_status=pstatus,
            placed_company=pcomp,
            placed_month=pmonth,
        )
        db.add(prof)
        student_profiles.append(prof)
    db.flush()

    companies = {}
    for cname in ["TechNova Solutions", "CloudWorks", "ABC Technologies", "Infosys", "NextGen Labs", "FinEdge Systems"]:
        c = Company(name=cname, industry="Information Technology")
        db.add(c)
        companies[cname] = c
    db.flush()

    today = date.today()
    jobs_spec = [
        ("TechNova Solutions", "Junior Software Developer", "Full-time", "Hybrid", "Pune", "6 LPA", today + timedelta(days=20), "Active", 60.0, 60.0, 65.0, ["BCA", "MCA"], ["Python", "SQL"]),
        ("CloudWorks", "Web Development Intern", "Internship", "Remote", "Remote", "₹15,000/month", today + timedelta(days=25), "Active", 60.0, 60.0, 60.0, ["BCA", "MCA", "BBA(CA)"], ["React", "JavaScript"]),
        ("ABC Technologies", "Data Analyst", "Full-time", "On-site", "Mumbai", "5.5 LPA", today - timedelta(days=10), "Closed", 65.0, 65.0, 70.0, ["MCA", "BCA"], ["Python", "SQL"]),
        ("Infosys", "System Engineer", "Full-time", "Hybrid", "Pune", "4.8 LPA", today + timedelta(days=30), "Draft", 60.0, 60.0, 65.0, ["MCA", "BCA"], ["Java", "SQL"]),
        ("NextGen Labs", "Python Developer Intern", "Internship", "Remote", "Remote", "₹18,000/month", today + timedelta(days=35), "Active", 60.0, 60.0, 60.0, ["MCA", "BBA(CA)"], ["Python", "FastAPI"]),
        ("FinEdge Systems", "QA Automation Engineer", "Full-time", "On-site", "Pune", "5 LPA", today + timedelta(days=40), "Active", 60.0, 60.0, 65.0, ["MCA", "BCA"], ["Python", "Selenium"]),
    ]
    jobs: list[JobOpportunity] = []
    for cname, title, jtype, wmode, loc, sal, dl, st, m10, m12, mg, courses, skills in jobs_spec:
        j = JobOpportunity(
            company_id=companies[cname].id,
            company_name=cname,
            title=title,
            description=f"Build and maintain scalable software solutions as a {title} at {cname}.",
            job_type=jtype,
            work_mode=wmode,
            location=loc,
            salary_package=sal,
            deadline=dl,
            external_link="https://example.com/careers",
            instructions="Upload an updated resume and review the eligibility criteria before applying.",
            status=st,
            min_10th_pct=m10,
            min_12th_pct=m12,
            min_grad_pct=mg,
            eligible_courses=courses,
            required_skills=skills,
            additional_requirements="No active backlogs.",
            is_verified=True,
            created_by=tpo_alex.id,
        )
        db.add(j)
        jobs.append(j)
    db.flush()

    app_specs = [
        ("APP-2026-0142", student_profiles[0], jobs[0], "Shortlisted", datetime(2026, 11, 18, 10, 0, tzinfo=timezone.utc), [
            ("Applied", "Application successfully submitted.", datetime(2026, 11, 18, 10, 0, tzinfo=timezone.utc)),
            ("Under Review", "Application is being reviewed.", datetime(2026, 11, 19, 11, 30, tzinfo=timezone.utc)),
            ("Shortlisted", "Student shortlisted for the next round.", datetime(2026, 11, 20, 14, 0, tzinfo=timezone.utc)),
        ]),
        ("APP-2026-0143", student_profiles[1], jobs[2], "Shortlisted", datetime(2026, 11, 21, 9, 30, tzinfo=timezone.utc), [
            ("Applied", "Application successfully submitted.", datetime(2026, 11, 21, 9, 30, tzinfo=timezone.utc)),
            ("Shortlisted", "Shortlisted for technical interview.", datetime(2026, 11, 22, 15, 45, tzinfo=timezone.utc)),
        ]),
        ("APP-2026-0144", student_profiles[2], jobs[1], "Interview", datetime(2026, 11, 20, 14, 0, tzinfo=timezone.utc), [
            ("Applied", "Application successfully submitted.", datetime(2026, 11, 20, 14, 0, tzinfo=timezone.utc)),
            ("Interview", "Scheduled for virtual technical interview.", datetime(2026, 11, 21, 16, 0, tzinfo=timezone.utc)),
        ]),
        ("APP-2026-0145", student_profiles[3], jobs[3], "Selected", datetime(2026, 11, 19, 11, 0, tzinfo=timezone.utc), [
            ("Applied", "Application successfully submitted.", datetime(2026, 11, 19, 11, 0, tzinfo=timezone.utc)),
            ("Selected", "Final offer extended by Infosys.", datetime(2026, 11, 22, 17, 0, tzinfo=timezone.utc)),
        ]),
        ("APP-2026-0146", student_profiles[4], jobs[4], "Under Review", datetime(2026, 11, 18, 16, 15, tzinfo=timezone.utc), [
            ("Applied", "Application successfully submitted.", datetime(2026, 11, 18, 16, 15, tzinfo=timezone.utc)),
            ("Under Review", "Profile forwarded to screening panel.", datetime(2026, 11, 19, 10, 0, tzinfo=timezone.utc)),
        ]),
        ("APP-2026-0147", student_profiles[5], jobs[0], "Selected", datetime(2026, 10, 14, 10, 0, tzinfo=timezone.utc), [
            ("Applied", "Application submitted.", datetime(2026, 10, 14, 10, 0, tzinfo=timezone.utc)),
            ("Selected", "Selected by TechNova Solutions.", datetime(2026, 10, 22, 12, 0, tzinfo=timezone.utc)),
        ]),
        ("APP-2026-0148", student_profiles[6], jobs[1], "Selected", datetime(2026, 9, 12, 10, 0, tzinfo=timezone.utc), [
            ("Applied", "Application submitted.", datetime(2026, 9, 12, 10, 0, tzinfo=timezone.utc)),
            ("Selected", "Selected by CloudWorks.", datetime(2026, 9, 20, 12, 0, tzinfo=timezone.utc)),
        ]),
        ("APP-2026-0149", student_profiles[7], jobs[4], "Rejected", datetime(2026, 11, 15, 10, 0, tzinfo=timezone.utc), [
            ("Applied", "Application submitted.", datetime(2026, 11, 15, 10, 0, tzinfo=timezone.utc)),
            ("Rejected", "Did not meet active backlog criteria.", datetime(2026, 11, 17, 12, 0, tzinfo=timezone.utc)),
        ]),
        ("APP-2026-0150", student_profiles[8], jobs[0], "Applied", datetime(2026, 11, 22, 10, 30, tzinfo=timezone.utc), [
            ("Applied", "Application successfully submitted.", datetime(2026, 11, 22, 10, 30, tzinfo=timezone.utc)),
        ]),
        ("APP-2026-0151", student_profiles[9], jobs[5], "Assessment", datetime(2026, 11, 17, 13, 0, tzinfo=timezone.utc), [
            ("Applied", "Application submitted.", datetime(2026, 11, 17, 13, 0, tzinfo=timezone.utc)),
            ("Assessment", "Online coding assessment link sent.", datetime(2026, 11, 18, 15, 0, tzinfo=timezone.utc)),
        ]),
    ]

    seeded_apps: list[Application] = []
    for code, stud, job, st, applied_dt, hist_list in app_specs:
        app = Application(
            application_code=code,
            student_id=stud.id,
            job_id=job.id,
            status=st,
            applied_at=applied_dt,
        )
        db.add(app)
        db.flush()
        seeded_apps.append(app)
        for h_status, h_remark, h_dt in hist_list:
            db.add(
                ApplicationStatusHistory(
                    application_id=app.id,
                    status=h_status,
                    remarks=h_remark,
                    changed_by=tpo_alex.id,
                    created_at=h_dt,
                )
            )

    drives = [
        CampusDrive(
            company_id=companies["TechNova Solutions"].id,
            title="TechNova interview round",
            drive_date=today + timedelta(days=5),
            time_label="10:00 AM",
            location="Placement cell",
            activity_type="Interview",
            created_by=tpo_alex.id,
        ),
        CampusDrive(
            company_id=companies["ABC Technologies"].id,
            title="ABC Technologies assessment",
            drive_date=today + timedelta(days=8),
            time_label="11:00 AM",
            location="Computer lab",
            activity_type="Assessment",
            created_by=tpo_alex.id,
        ),
        CampusDrive(
            company_id=None,
            title="Placement readiness workshop",
            drive_date=today + timedelta(days=12),
            time_label="2:00 PM",
            location="Seminar hall",
            activity_type="Workshop",
            created_by=tpo_alex.id,
        ),
    ]
    db.add_all(drives)

    notifications_spec = [
        ("New Student Application Received", "Rahul Sharma has applied for Junior Software Developer at TechNova Solutions.", "New Applications", "View Application", "/tpo/applications/1", False, datetime(2026, 11, 23, 10, 30, tzinfo=timezone.utc)),
        ("Application Status Updated", "Priya Patil's application for Data Analyst at ABC Technologies has been updated to Shortlisted.", "Application Updates", "View Application", "/tpo/applications/2", False, datetime(2026, 11, 22, 15, 45, tzinfo=timezone.utc)),
        ("Application Deadline Approaching", "The application deadline for Web Development Intern at CloudWorks is approaching.", "Deadlines & Reminders", "View Opportunity", "/tpo/opportunities", True, datetime(2026, 11, 21, 9, 0, tzinfo=timezone.utc)),
        ("Opportunity Successfully Published", "Junior Software Developer at TechNova Solutions is now visible to eligible students.", "Placement Opportunities", "View Opportunity", "/tpo/opportunities", True, datetime(2026, 11, 20, 11, 20, tzinfo=timezone.utc)),
        ("Student Account Restriction Updated", "A Placement Coordinator has submitted an update regarding a student's account.", "Coordinator Updates", "Review Update", "/tpo/students", True, datetime(2026, 11, 19, 14, 15, tzinfo=timezone.utc)),
        ("New Applications Received", "Five new student applications have been submitted today.", "New Applications", None, None, True, datetime(2026, 11, 18, 16, 30, tzinfo=timezone.utc)),
    ]
    for officer in (tpo_alex, tpo_abhilasha):
        for title, msg, cat, act_label, act_target, is_read, dt in notifications_spec:
            db.add(
                Notification(
                    user_id=officer.id,
                    title=title,
                    message=msg,
                    category=cat,
                    action_label=act_label,
                    action_target=act_target,
                    is_read=is_read,
                    created_at=dt,
                )
            )

    for job in (jobs[0], jobs[1], jobs[2], jobs[4], jobs[5]):
        db.add(
            CoordinatorOpportunityAssignment(
                coordinator_id=coord_nisha.id,
                opportunity_id=job.id,
                assigned_by=tpo_alex.id,
            )
        )

    upcoming_int_date = date.today() + timedelta(days=5)
    past_int_date = date.today() - timedelta(days=3)
    int_upcoming = CoordinatorInterview(
        interview_code="INT-2026-001",
        application_id=seeded_apps[2].id,
        coordinator_id=coord_nisha.id,
        interview_round="Technical Interview",
        interview_date=upcoming_int_date,
        interview_time="11:30",
        interview_mode="Online",
        meeting_link="https://meet.example.com/cloudworks-tech",
        additional_instructions="Keep GitHub portfolio ready.",
        interview_status="Scheduled",
        attendance="Pending",
        interview_result="Pending",
    )
    int_completed = CoordinatorInterview(
        interview_code="INT-2026-002",
        application_id=seeded_apps[5].id,
        coordinator_id=coord_nisha.id,
        interview_round="HR Interview",
        interview_date=past_int_date,
        interview_time="14:00",
        interview_mode="Offline",
        venue="Placement Cell Room 2",
        additional_instructions="Bring academic marksheets.",
        interview_status="Completed",
        attendance="Attended",
        interview_result="Selected for Next Round",
        remarks="Strong communication and FastAPI project knowledge.",
    )
    db.add_all([int_upcoming, int_completed])
    db.flush()
    db.add_all([
        CoordinatorInterviewHistory(
            interview_id=int_upcoming.id,
            event="Scheduled",
            details="Technical Interview scheduled",
            updated_by=coord_nisha.name,
            snapshot={"interview_date": upcoming_int_date.isoformat(), "interview_time": "11:30"},
        ),
        CoordinatorInterviewHistory(
            interview_id=int_completed.id,
            event="Result Recorded",
            details="Attended · Selected for Next Round",
            updated_by=coord_nisha.name,
            snapshot={"attendance": "Attended", "interview_result": "Selected for Next Round"},
        ),
    ])

    ticket_specs = [
        ("SUP-0001", student_profiles[0], seeded_apps[0], jobs[0], "Technical round preparation notes", "Interview Issues", "Medium", "Could you share the assessment format for TechNova Solutions?", "Waiting for Student"),
        ("SUP-0002", student_profiles[1], seeded_apps[1], jobs[2], "Resume update confirmation", "Profile Issues", "Low", "Please confirm if my updated PDF resume is visible to ABC Technologies.", "In Progress"),
        ("SUP-0003", student_profiles[4], seeded_apps[4], jobs[4], "Clarification about eligibility criteria", "Application Issues", "High", "Can BBA(CA) students participate in NextGen Labs coding test?", "Open"),
    ]
    for code, stud, app_obj, job_obj, subj, cat, prio, desc, tstatus in ticket_specs:
        ticket = SupportTicket(
            ticket_code=code,
            student_id=stud.id,
            assigned_coordinator_id=coord_nisha.id,
            related_application_id=app_obj.id,
            related_opportunity_id=job_obj.id,
            subject=subj,
            category=cat,
            priority=prio,
            description=desc,
            status=tstatus,
        )
        db.add(ticket)
        db.flush()
        db.add(
            SupportTicketMessage(
                ticket_id=ticket.id,
                sender_user_id=stud.user_id,
                sender_role="student",
                sender_name=stud.user.name,
                message=desc,
            )
        )
        db.add(
            SupportTicketHistory(
                ticket_id=ticket.id,
                action_type="submitted",
                previous_status=None,
                new_status=tstatus,
                description="Support request submitted by student.",
                performed_by_name=stud.user.name,
                performed_by_role="Student",
            )
        )

    coord_notifs = [
        ("Opportunity Assigned by TPO", "Junior Software Developer at TechNova Solutions has been assigned to you.", "assignedOpportunities", "View Opportunity", "/coordinator/opportunities/1", False),
        ("New Application Submitted", "Sneha Kulkarni applied for Python Developer Intern at NextGen Labs.", "newStudentApplications", "Review Application", "/coordinator/applications/5", False),
        ("Upcoming Interview Scheduled", "Arjun Mehta has a scheduled Technical Interview with CloudWorks.", "interviewScheduling", "View Schedule", "/coordinator/interviews/1", True),
        ("Student Support Query Received", "Sneha Kulkarni submitted SUP-0003 about eligibility criteria.", "studentSupportRequests", "Open Ticket", "/coordinator/support/SUP-0003", False),
    ]
    for title, msg, cat, act_label, act_target, is_read in coord_notifs:
        db.add(
            Notification(
                user_id=coord_nisha.id,
                title=title,
                message=msg,
                category=cat,
                action_label=act_label,
                action_target=act_target,
                is_read=is_read,
            )
        )

    db.commit()
