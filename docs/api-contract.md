# PlaceTrack API Contract

Base URL: `/api/v1`

All protected endpoints require `Authorization: Bearer <access_token>` (JWT).
TPO endpoints (`/api/v1/tpo/...`) require `role === "tpo"` and return `403 Forbidden` for student tokens.

Student endpoints (`/api/v1/student/...`) require a valid JWT and student role, then scope profile, files, applications, saved listings and notifications to that authenticated student. Student application responses translate shared TPO values: `Under Review` → `Assessment`, `Shortlisted` → `Interview`, and `Selected` → `Offer`. The persisted shared status is unchanged. See [student frontend mapping](student-frontend-api-mapping.md) for the page mapping and [schema notes](student-database-schema.md) for migration caveats.

## Authentication (`/api/v1/auth`)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/v1/auth/login` | Public | Authenticate user (`email`, `password`) and return `access_token`, `token_type`, and `user` |
| `POST` | `/api/v1/auth/forgot-password` | Public | Generate a 15-minute single-use password reset token (always returns generic `200`; logs local reset link to server console until SMTP is configured) |
| `POST` | `/api/v1/auth/reset-password` | Public | Reset password with a valid unused reset token (`token`, `new_password`) |
| `GET` | `/api/v1/auth/me` | Any authenticated | Return current authenticated user |
| `POST` | `/api/v1/auth/logout` | Any authenticated | Acknowledge session sign-out |

## Student Module

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/v1/auth/register` | Public | Register a student only and return a JWT |
| `GET`, `PUT` | `/api/v1/student/profile` | Student | Read/update own contact/profile fields |
| `GET`, `PUT` | `/api/v1/student/academics` | Student | Read/store existing education fields and sync eligibility summary columns |
| `GET`, `PUT`, `POST`, `DELETE` | `/api/v1/student/skills` and `/api/v1/student/skills/{id}` | Student | Manage categorized skills |
| `GET`, `POST`, `PUT`, `DELETE` | `/api/v1/student/certifications[/{id}]` | Student | Manage own certifications |
| `GET`, `POST`, `PUT`, `DELETE` | `/api/v1/student/projects[/{id}]` | Student | Manage own projects |
| `GET`, `POST` | `/api/v1/student/profile/photo` | Student | Fetch/upload own JPG/PNG profile photo |
| `GET`, `POST`, `DELETE` | `/api/v1/student/resume` | Student | Resume metadata, PDF upload/replace and delete |
| `GET` | `/api/v1/student/resume/file` | Student | Download own stored PDF |
| `GET` | `/api/v1/student/opportunities` | Student | Search active/unexpired listings and eligibility |
| `GET` | `/api/v1/student/opportunities/{id}` | Student | Read opportunity details |
| `GET`, `POST`, `DELETE` | `/api/v1/student/saved-opportunities[/{id}]` | Student | List/save/unsave own listings |
| `GET`, `POST` | `/api/v1/student/applications` | Student | List own applications or apply once to an eligible opportunity |
| `GET` | `/api/v1/student/applications/{id}` | Student | Read own application and history |
| `PATCH` | `/api/v1/student/applications/{id}/withdraw` | Student | Withdraw from permitted stages |
| `GET` | `/api/v1/student/interviews` | Student | List interviews scheduled for the authenticated student |
| `GET`, `POST` | `/api/v1/student/support` | Student | List own support tickets or create a new ticket routed to assigned coordinator |
| `POST` | `/api/v1/student/support/{ticket_id}/messages` | Student | Append a student reply to an own support ticket |
| `GET` | `/api/v1/student/dashboard` | Student | Database-derived statistics and recent/upcoming items |
| `GET` | `/api/v1/student/notifications` | Student | List own notifications (`unread_only=true` supported) |
| `GET` | `/api/v1/student/notifications/unread-count` | Student | Get unread count |
| `PATCH`, `POST` | `/api/v1/student/notifications/{id}/read`, `/api/v1/student/notifications/read-all` | Student | Mark one or all read |
| `GET`, `PUT` | `/api/v1/student/settings` and `/api/v1/student/settings/profile` | Student | Read or update supported account fields |
| `PUT` | `/api/v1/student/settings/preferences` | Student | Update supported notification preferences |
| `PUT` | `/api/v1/student/settings/password` | Student | Change password after current-password verification |
| `DELETE` | `/api/v1/student/account` | Student | Delete own account and owned data |

## TPO Dashboard & Search

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/tpo/dashboard` | TPO | Returns KPI stats (`total_students`, `active_opportunities`, `total_applications`, `students_placed`), stage counts for chart, upcoming activities, and recent applications |
| `GET` | `/api/v1/tpo/search` | TPO | Global live search (`q`, `limit`) across opportunities, students, applications, companies, and campus drives |

## TPO Opportunities (`/api/v1/tpo/opportunities`)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/tpo/opportunities` | TPO | List opportunities with `search`, `status`, `job_type`, `work_mode`, `sort_by`, `page`, `page_size` plus summary counts |
| `POST` | `/api/v1/tpo/opportunities` | TPO | Create opportunity (validates required fields, 0–100 percentages, `https://` URL) and log audit entry |
| `GET` | `/api/v1/tpo/opportunities/{id}` | TPO | Fetch single opportunity with applicant count |
| `PUT` | `/api/v1/tpo/opportunities/{id}` | TPO | Update opportunity details and eligibility |
| `PATCH` | `/api/v1/tpo/opportunities/{id}/status` | TPO | Transition offering status (`Active`, `Draft`, `Closed`) |
| `PATCH` | `/api/v1/tpo/opportunities/{id}/verify` | TPO | Mark opportunity listing as verified/unverified and record `AuditLog` |
| `GET` | `/api/v1/tpo/opportunities/{id}/eligible-students` | TPO | List students meeting percentage, course, and backlog criteria |
| `GET` | `/api/v1/tpo/coordinators` | TPO | List active placement coordinators available for assignment |
| `GET` | `/api/v1/tpo/opportunities/{id}/coordinators` | TPO | List coordinators currently assigned to an opportunity |
| `PUT` | `/api/v1/tpo/opportunities/{id}/coordinators` | TPO | Replace coordinator assignments (`{ "coordinator_ids": [...] }`), notify newly assigned coordinators, and record `AuditLog` |
| `POST` | `/api/v1/tpo/opportunities/close-expired` | TPO | Transition all overdue `Active` listings past deadline to `Closed` and record `AuditLog` |
| `GET` | `/api/v1/tpo/opportunities/export` | TPO | Export managed opportunities (`status` filter) as CSV including `Work Mode` and `Deadline` |
| `DELETE` | `/api/v1/tpo/opportunities/{id}` | TPO | Safe delete — returns `409 Conflict` if active applications exist |

## TPO Companies & Campus Drives

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/tpo/companies` | TPO | List partner companies (`search`, `industry`) with linked opportunity counts |
| `POST` | `/api/v1/tpo/companies` | TPO | Create partner company (`409 Conflict` on duplicate name) |
| `PUT` | `/api/v1/tpo/companies/{id}` | TPO | Update company details and sync `company_name` on linked opportunities |
| `DELETE` | `/api/v1/tpo/companies/{id}` | TPO | Delete company (`409 Conflict` if linked job opportunities exist) |
| `GET` | `/api/v1/tpo/drives` | TPO | List scheduled campus drives / placement activities (`upcoming_only`, `activity_type`) |
| `GET` | `/api/v1/tpo/drives/export` | TPO | Export scheduled campus drives (`upcoming_only`, `activity_type`) as CSV |
| `POST` | `/api/v1/tpo/drives` | TPO | Create campus drive (`409 Conflict` on duplicate company + title + drive_date) |
| `PUT` | `/api/v1/tpo/drives/{id}` | TPO | Update campus drive schedule, location, or activity type |
| `DELETE` | `/api/v1/tpo/drives/{id}` | TPO | Delete scheduled campus drive and record `AuditLog` |

## TPO Applications (`/api/v1/tpo/applications`)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/tpo/applications` | TPO | List applications with `search`, `opportunity_id`, `status`, `course`, `sort_by`, `page`, `page_size` and KPI counts |
| `GET` | `/api/v1/tpo/applications/{id}` | TPO | Get full applicant profile, academic info, skills/resume, and chronological status history |
| `PATCH` | `/api/v1/tpo/applications/{id}/status` | TPO | Update status (including `Offer Accepted` locking `is_eligible=False` and `Offer Declined` restoring eligibility if no accepted offer remains), append `ApplicationStatusHistory`, notify, and record `AuditLog` |
| `PATCH` | `/api/v1/tpo/applications/bulk-status` | TPO | Batch-update status across up to 100 application IDs with history, notifications, and `AuditLog` |
| `GET` | `/api/v1/tpo/applications/export` | TPO | Export filtered applications (`search`, `opportunity_id`, `status`, `course`) as CSV |
| `GET` | `/api/v1/tpo/applications/{id}/resume` | TPO | Download / preview student's uploaded resume PDF |

## TPO Students (`/api/v1/tpo/students`)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/tpo/students` | TPO | List students with `search`, `course`, `academic_year`, `placement_status`, `eligibility`, `sort_by`, `page`, `page_size` and KPI counts |
| `POST` | `/api/v1/tpo/students` | TPO | Register a new student profile (`409 Conflict` on duplicate email or student_code) |
| `GET` | `/api/v1/tpo/students/import-template` | TPO | Download ready-to-fill CSV template for batch student onboarding |
| `POST` | `/api/v1/tpo/students/import-csv` | TPO | Validate and bulk-import student accounts (`{ "csv_text": "...", "default_password": "..." }`) with row-level error reporting |
| `GET` | `/api/v1/tpo/students/export` | TPO | Export filtered student profiles and academic scores as CSV |
| `POST` | `/api/v1/tpo/students/recalculate-eligibility` | TPO | Recompute `is_eligible` across all students from active backlog counts |
| `GET` | `/api/v1/tpo/students/{id}` | TPO | Fetch full student profile details |
| `PUT` | `/api/v1/tpo/students/{id}` | TPO | Update student academics, skills, eligibility (notifies on toggle), and placement status |
| `GET` | `/api/v1/tpo/students/{id}/applications` | TPO | List all applications submitted by the given student |

## TPO Placement Reports & Audit Logs

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/tpo/reports` | TPO | Analytics summary by `academic_year`: KPIs, status distribution, course-wise, company-wise, monthly trends |
| `GET` | `/api/v1/tpo/reports/analytics` | TPO | Work-mode distribution (`On-site`, `Hybrid`, `Remote`), job-type split, and course-wise conversion rates |
| `GET` | `/api/v1/tpo/reports/export/{report_type}` | TPO | Download CSV for `students`, `companies`, or `applications` |
| `GET` | `/api/v1/tpo/audit-logs` | TPO | Paginated audit trail (`search`, `entity_type`, `page`, `page_size`) |
| `GET` | `/api/v1/tpo/audit-logs/export` | TPO | Download filtered audit log entries as CSV |

## TPO Notifications & Settings

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/tpo/notifications` | TPO | Filter by `tab` (`all`, `unread`, `read`), `category`, `page`, `page_size` |
| `PATCH` | `/api/v1/tpo/notifications/{id}/read` | TPO | Mark single notification as read |
| `POST` | `/api/v1/tpo/notifications/read-all` | TPO | Mark all TPO notifications as read |
| `POST` | `/api/v1/tpo/notifications/scan-deadlines` | TPO | Scan active opportunities closing within `days_ahead` and create deduplicated TPO reminders |
| `DELETE` | `/api/v1/tpo/notifications/{id}` | TPO | Delete a TPO notification and record `AuditLog` |
| `GET` | `/api/v1/tpo/settings` | TPO | Fetch account info, notification preferences, and admin preferences |
| `PUT` | `/api/v1/tpo/settings/profile` | TPO | Update TPO name, contact number, and institution (role stays read-only) |
| `PUT` | `/api/v1/tpo/settings/password` | TPO | Change password after verifying current password |
| `PUT` | `/api/v1/tpo/settings/preferences` | TPO | Save notification toggles and administrative defaults |
| `POST` | `/api/v1/tpo/settings/deletion-request` | TPO | Log institutional authorization request for account deletion (`AuditLog`) |

## Coordinator Module (`/api/v1/coordinator`)

All Coordinator routes require `Authorization: Bearer <access_token>` with `role === "coordinator"` (`403 Forbidden` for student/TPO tokens). Opportunities, applications, interviews, and support tickets are scoped to records assigned to the authenticated Coordinator.

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/coordinator/dashboard` | Coordinator | KPIs, assigned opportunities, pending reviews, upcoming interviews, and recent activity |
| `GET` | `/api/v1/coordinator/analytics` | Coordinator | Assignment-scoped shortlist rate, interview completion rate, and status/opportunity breakdowns |
| `GET` | `/api/v1/coordinator/opportunities` | Coordinator | List opportunities assigned to the coordinator with application counts |
| `GET` | `/api/v1/coordinator/opportunities/{id}` | Coordinator | Read details of an assigned opportunity |
| `GET` | `/api/v1/coordinator/applications` | Coordinator | List applications for assigned opportunities (`status`, `search` filters) |
| `GET` | `/api/v1/coordinator/applications/export` | Coordinator | Export assignment-scoped applications (`status`, `search`) as CSV |
| `GET` | `/api/v1/coordinator/applications/pending-scheduling` | Coordinator | List `Shortlisted` applications without an active interview schedule |
| `GET` | `/api/v1/coordinator/applications/{id}` | Coordinator | Full applicant profile, academics, skills, certifications, resume metadata, and status history |
| `PATCH` | `/api/v1/coordinator/applications/{id}/status` | Coordinator | Validate transition (`Offer` → `Selected`; `Offer Accepted` locks `is_eligible=False`; `Offer Declined` unlocks if `backlogs==0`), append history, notify student, and record `AuditLog` |
| `GET` | `/api/v1/coordinator/applications/{id}/resume` | Coordinator | View/download student resume PDF (`?download=true`) |
| `GET` | `/api/v1/coordinator/interviews` | Coordinator | Interview overview metrics, scheduled list, and pending scheduling queue |
| `GET` | `/api/v1/coordinator/interviews/export` | Coordinator | Export coordinator-scheduled interviews and results as CSV |
| `GET` | `/api/v1/coordinator/interviews/{id}` | Coordinator | Interview details and chronological schedule/result audit history |
| `POST` | `/api/v1/coordinator/interviews` | Coordinator | Schedule interview for a `Shortlisted` application (blocks duplicate active round `409`) |
| `PATCH`, `POST` | `/api/v1/coordinator/interviews/{id}`, `.../reschedule` | Coordinator | Reschedule active interview, validate future slot, and record history |
| `PATCH` | `/api/v1/coordinator/interviews/{id}/result` | Coordinator | Record attendance & result after scheduled start time and sync application status |
| `POST` | `/api/v1/coordinator/interviews/{id}/cancel` | Coordinator | Cancel an active scheduled interview and notify student |
| `GET`, `POST` | `/api/v1/coordinator/support` | Coordinator | List assigned support tickets + summary KPIs, or create a support ticket |
| `GET` | `/api/v1/coordinator/support/{id}` | Coordinator | Fetch full support ticket context, messages, and history |
| `POST` | `/api/v1/coordinator/support/{id}/responses` | Coordinator | Add coordinator reply message to support conversation and notify the student |
| `PATCH` | `/api/v1/coordinator/support/{id}/status` | Coordinator | Transition support ticket status (`Open`, `In Progress`, `Waiting for Student`, `Escalated`, `Resolved`, `Closed`) and notify the student |
| `POST` | `/api/v1/coordinator/support/{id}/escalate` | Coordinator | Escalate ticket to TPO, notify active TPO accounts, and record `AuditLog` |
| `GET` | `/api/v1/coordinator/notifications` | Coordinator | List coordinator notifications and unread count |
| `GET` | `/api/v1/coordinator/notifications/unread-count` | Coordinator | Return `{ "unread_count": int }` |
| `PATCH` | `/api/v1/coordinator/notifications/{id}/read` | Coordinator | Mark single notification as read |
| `PATCH`, `POST` | `/api/v1/coordinator/notifications/read-all` | Coordinator | Mark all coordinator notifications read |
| `GET`, `PATCH`, `PUT` | `/api/v1/coordinator/profile` | Coordinator | Read or update coordinator name, 10-digit Indian mobile, and department |
| `GET`, `PATCH`, `PUT` | `/api/v1/coordinator/notification-preferences` | Coordinator | Read or update coordinator notification alert toggles |
| `PATCH`, `PUT` | `/api/v1/coordinator/password` | Coordinator | Change coordinator password after current-password verification |
| `POST` | `/api/v1/coordinator/deletion-request` | Coordinator | Log institutional deletion review request (`AuditLog`) |
