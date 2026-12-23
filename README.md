# PlaceTrack

PlaceTrack is a placement tracking application with an existing FastAPI TPO backend and HTML/CSS/JavaScript frontend. Student API routes share the checked-in TPO SQLAlchemy models and database.

## Backend setup

Requirements: Python 3.11+, MySQL 8+, and a database/user with permission to create and update PlaceTrack tables.

```powershell
cd backend
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Edit `backend/.env` with a dedicated MySQL account and a long random `SECRET_KEY`. Create the schema first:

```sql
CREATE DATABASE placetrack CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'placetrack_user'@'localhost' IDENTIFIED BY 'replace-with-a-unique-password';
GRANT ALL PRIVILEGES ON placetrack.* TO 'placetrack_user'@'localhost';
```

The example URL is `mysql+pymysql://placetrack_user:...@127.0.0.1:3306/placetrack?charset=utf8mb4`. For a brand-new database, apply the migrations in order (`000_baseline.sql`, `001_student_module.sql`, `002_coordinator_module.sql`, `003_add_work_mode.sql`). For an existing TPO database, first verify its shared schema against [`docs/mysql-compatibility-review.md`](docs/mysql-compatibility-review.md), then rehearse `backend/migrations/001_student_module.sql` and `002_coordinator_module.sql` on a restored clone. Those additive migrations require existing InnoDB parent tables with signed `INT` primary keys; they stop before changes otherwise. The API no longer calls `create_all()` or inserts demo records at startup; provision the complete schema before starting it.

Start the API from `backend`:

```powershell
uvicorn app.main:app --reload
```

Swagger UI is at `http://127.0.0.1:8000/docs`; readiness is `http://127.0.0.1:8000/health`.

## Frontend setup

Serve the existing frontend from the repository root with VS Code Live Server on port 5500, or use:

```powershell
cd frontend
py -m http.server 5500
```

Open `http://127.0.0.1:5500/`. `frontend/js/data/api.js` uses `http://127.0.0.1:8000/api/v1`; set `window.PLACETRACK_API_URL` before it loads to override it. CORS defaults include localhost ports 5500, 3000, 5173 and 8001.

## Student API

Student endpoints require a Bearer access token unless stated otherwise.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/v1/auth/register` | Create student user/profile and return token |
| POST | `/api/v1/auth/login` | Login |
| POST | `/api/v1/auth/forgot-password` | Request a password reset link (generic 200; logs local link to server console without SMTP) |
| POST | `/api/v1/auth/reset-password` | Reset password using single-use reset token |
| GET | `/api/v1/student/profile` | Read own profile |
| PUT | `/api/v1/student/profile` | Update supported personal fields |
| GET/PUT | `/api/v1/student/academics` | Read/update education history |
| GET/PUT | `/api/v1/student/skills` | List or replace own categorized skills |
| DELETE | `/api/v1/student/skills/{skill_id}` | Delete own skill |
| GET/POST/PUT/DELETE | `/api/v1/student/certifications[/{id}]` | Certification records |
| GET/POST/PUT/DELETE | `/api/v1/student/projects[/{id}]` | Project records |
| POST/GET | `/api/v1/student/profile/photo` | Upload and fetch private profile photo |
| GET | `/api/v1/student/resume` | Resume metadata |
| POST | `/api/v1/student/resume` | Upload/replace PDF (5 MiB limit) |
| GET | `/api/v1/student/resume/file` | Download own PDF |
| DELETE | `/api/v1/student/resume` | Delete own resume |
| GET | `/api/v1/student/opportunities` | Active unexpired listings; filters `search`, `company`, `role`, `location`, `skill`, `job_type` |
| GET | `/api/v1/student/opportunities/{id}` | Opportunity details and eligibility |
| GET | `/api/v1/student/saved-opportunities` | Own saved opportunity IDs |
| POST/DELETE | `/api/v1/student/saved-opportunities/{id}` | Save or remove a listing |
| GET/POST | `/api/v1/student/applications` | List/apply (POST JSON `{ "opportunity_id": 1 }`) |
| GET | `/api/v1/student/applications/{id}` | Own application and status history |
| PATCH | `/api/v1/student/applications/{id}/withdraw` | Withdraw when allowed |
| GET | `/api/v1/student/interviews` | List own scheduled/past interviews |
| GET/POST | `/api/v1/student/support` | List own support tickets or submit a new ticket |
| POST | `/api/v1/student/support/{ticket_id}/messages` | Reply on an own support ticket |
| GET | `/api/v1/student/notifications` | Own notifications; optional `unread_only=true` |
| GET | `/api/v1/student/notifications/unread-count` | Unread count |
| PATCH | `/api/v1/student/notifications/{id}/read` | Mark one read |
| POST | `/api/v1/student/notifications/read-all` | Mark all read |
| GET | `/api/v1/student/dashboard` | Database-derived dashboard totals and lists |
| GET | `/api/v1/student/settings` | Account and notification preference details |
| PUT | `/api/v1/student/settings/preferences` | Update notification settings |
| PUT | `/api/v1/student/settings/profile` | Update supported account fields |
| PUT | `/api/v1/student/settings/password` | JSON `{ "current_password": "...", "new_password": "..." }` |
| DELETE | `/api/v1/student/account` | Deactivate account and retain student/application history |

Registration JSON fields match the existing wizard: `fullName`, `collegeEmail`, `contactNumber`, `studentId`, `course`, `academicYear`, `division`, `department`, `password`. The public route always assigns `student` role. Passwords use Argon2. Logout is client-side token removal; JWTs expire after the configured 60 minutes and cannot be individually revoked.

## Database and shared TPO behavior

The module uses the existing shared users, profiles, job opportunities, applications, status history and notifications tables. It does not create a second opportunity or application table. TPO-authored statuses and existing TPO response shapes remain intact. Student application records begin `Applied`; students cannot set review/interview/offer statuses. Application uniqueness is enforced by the existing unique student/job database constraint. Details and schema notes: [`docs/student-database-schema.md`](docs/student-database-schema.md). Frontend mapping: [`docs/student-frontend-api-mapping.md`](docs/student-frontend-api-mapping.md). API contract: [`docs/api-contract.md`](docs/api-contract.md).

## Testing

From `backend`, with dependencies installed:

```powershell
pytest -q
```

`backend/tests` uses an isolated in-memory SQLite database per test, never the configured MySQL database. Run it in the project environment with `python -m pytest -q`. It covers authentication, student profile/academics, skills/certifications/projects, resume upload/download/delete, opportunity filtering/saves, applications, status translation, dashboard, notifications, settings and account deactivation alongside the existing TPO/auth tests. Live MySQL migration/integration verification is still pending because this workspace has no database credentials. Demo seed data remains available only through an explicit development/test call; normal API startup does not run it.

## Current implementation limits

Student pages use the API for the user/profile, academic, skills, certification, project, resume, opportunity, application, dashboard, notification and settings data described in the mapping. The registration wizard keeps its not-yet-submitted form values temporarily in browser storage. Profile section progress is presentation state in browser storage. MySQL compatibility still needs verification against the actual shared instance before applying the migration; an unauthenticated local root connection was denied. A separate TPO deployment must share the same database and existing status vocabulary.
