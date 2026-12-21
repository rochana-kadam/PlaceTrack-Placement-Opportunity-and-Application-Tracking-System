# PlaceTrack API Contract

Base URL: `/api/v1`

All protected endpoints require `Authorization: Bearer <access_token>` (JWT).
TPO endpoints (`/api/v1/tpo/...`) require `role === "tpo"` and return `403 Forbidden` for student tokens.

## Authentication (`/api/v1/auth`)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/v1/auth/login` | Public | Authenticate user (`email`, `password`) and return `access_token`, `token_type`, and `user` |
| `GET` | `/api/v1/auth/me` | Any authenticated | Return current authenticated user |
| `POST` | `/api/v1/auth/logout` | Any authenticated | Acknowledge session sign-out |

## TPO Dashboard & Search

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/tpo/dashboard` | TPO | Returns KPI stats (`total_students`, `active_opportunities`, `total_applications`, `students_placed`), stage counts for chart, upcoming activities, and recent applications |
| `GET` | `/api/v1/tpo/search` | TPO | Global live search (`q`, `limit`) across opportunities, students, applications, companies, and campus drives |

## TPO Opportunities (`/api/v1/tpo/opportunities`)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/tpo/opportunities` | TPO | List opportunities with `search`, `status`, `job_type`, `sort_by`, `page`, `page_size` plus summary counts |
| `POST` | `/api/v1/tpo/opportunities` | TPO | Create opportunity (validates required fields, 0–100 percentages, `https://` URL) and log audit entry |
| `GET` | `/api/v1/tpo/opportunities/{id}` | TPO | Fetch single opportunity with applicant count |
| `PUT` | `/api/v1/tpo/opportunities/{id}` | TPO | Update opportunity details and eligibility |
| `PATCH` | `/api/v1/tpo/opportunities/{id}/status` | TPO | Transition offering status (`Active`, `Draft`, `Closed`) |
| `PATCH` | `/api/v1/tpo/opportunities/{id}/verify` | TPO | Mark opportunity listing as verified/unverified and record `AuditLog` |
| `GET` | `/api/v1/tpo/opportunities/{id}/eligible-students` | TPO | List students meeting percentage, course, and backlog criteria |
| `DELETE` | `/api/v1/tpo/opportunities/{id}` | TPO | Safe delete — returns `409 Conflict` if active applications exist |

## TPO Companies & Campus Drives

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/tpo/companies` | TPO | List partner companies (`search`) with linked opportunity counts |
| `POST` | `/api/v1/tpo/companies` | TPO | Create partner company (`409 Conflict` on duplicate name) |
| `PUT` | `/api/v1/tpo/companies/{id}` | TPO | Update company details and sync `company_name` on linked opportunities |
| `DELETE` | `/api/v1/tpo/companies/{id}` | TPO | Delete company (`409 Conflict` if linked job opportunities exist) |
| `GET` | `/api/v1/tpo/drives` | TPO | List scheduled campus drives / placement activities |
| `POST` | `/api/v1/tpo/drives` | TPO | Create campus drive (`409 Conflict` on duplicate company + title + drive_date) |
| `PUT` | `/api/v1/tpo/drives/{id}` | TPO | Update campus drive schedule, location, or activity type |
| `DELETE` | `/api/v1/tpo/drives/{id}` | TPO | Delete scheduled campus drive and record `AuditLog` |

## TPO Applications (`/api/v1/tpo/applications`)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/tpo/applications` | TPO | List applications with `search`, `opportunity_id`, `status`, `course`, `sort_by`, `page`, `page_size` and KPI counts |
| `GET` | `/api/v1/tpo/applications/{id}` | TPO | Get full applicant profile, academic info, skills/resume, and chronological status history |
| `PATCH` | `/api/v1/tpo/applications/{id}/status` | TPO | Update status, append `ApplicationStatusHistory`, recalculate student placement status when toggled off `Selected`, notify, and record `AuditLog` |
| `GET` | `/api/v1/tpo/applications/{id}/resume` | TPO | Download / preview student's uploaded resume PDF |

## TPO Students (`/api/v1/tpo/students`)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/tpo/students` | TPO | List students with `search`, `course`, `academic_year`, `placement_status`, `eligibility`, `sort_by`, `page`, `page_size` and KPI counts |
| `POST` | `/api/v1/tpo/students` | TPO | Register a new student profile (`409 Conflict` on duplicate email or student_code) |
| `GET` | `/api/v1/tpo/students/{id}` | TPO | Fetch full student profile details |
| `PUT` | `/api/v1/tpo/students/{id}` | TPO | Update student academics, skills, eligibility (notifies on toggle), and placement status |
| `GET` | `/api/v1/tpo/students/{id}/applications` | TPO | List all applications submitted by the given student |

## TPO Placement Reports & Audit Logs

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/tpo/reports` | TPO | Analytics summary by `academic_year`: KPIs, status distribution, course-wise, company-wise, monthly trends |
| `GET` | `/api/v1/tpo/reports/export/{report_type}` | TPO | Download CSV for `students`, `companies`, or `applications` |
| `GET` | `/api/v1/tpo/audit-logs` | TPO | Paginated audit trail (`search`, `entity_type`, `page`, `page_size`) |

## TPO Notifications & Settings

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/tpo/notifications` | TPO | Filter by `tab` (`all`, `unread`, `read`), `category`, `page`, `page_size` |
| `PATCH` | `/api/v1/tpo/notifications/{id}/read` | TPO | Mark single notification as read |
| `POST` | `/api/v1/tpo/notifications/read-all` | TPO | Mark all TPO notifications as read |
| `DELETE` | `/api/v1/tpo/notifications/{id}` | TPO | Delete a TPO notification and record `AuditLog` |
| `GET` | `/api/v1/tpo/settings` | TPO | Fetch account info, notification preferences, and admin preferences |
| `PUT` | `/api/v1/tpo/settings/profile` | TPO | Update TPO name, contact number, and institution (role stays read-only) |
| `PUT` | `/api/v1/tpo/settings/password` | TPO | Change password after verifying current password |
| `PUT` | `/api/v1/tpo/settings/preferences` | TPO | Save notification toggles and administrative defaults |
| `POST` | `/api/v1/tpo/settings/deletion-request` | TPO | Log institutional authorization request for account deletion (`AuditLog`) |
