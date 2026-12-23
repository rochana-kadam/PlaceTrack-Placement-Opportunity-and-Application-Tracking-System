# Student frontend to API mapping

The existing HTML and CSS are preserved. Each student page still uses its page script and IDs; data forms now load and submit through `frontend/js/data/api.js`. The wizard temporarily holds pre-registration values in browser storage until the final account creation step because no backend account exists before that submission.

| Page | Backend data/functionality | API methods | Tables |
|---|---|---|---|
| `index.html` | Login and role redirect | `POST /auth/login` | users |
| `student-registration.html`, `student-academic.html`, `student-security.html` | Staged registration fields; final create/login | `POST /auth/register` | users, student_profiles, student_academic_details |
| `student-profile-personal.html` | Personal details and stored JPG/PNG photo | `GET/PUT /student/profile`; `GET/POST /student/profile/photo` | users, student_profiles, private file storage |
| `student-profile-education.html` | Education institutions, boards, years, scores and backlog counts | `GET/PUT /student/academics` | student_profiles, student_academic_details |
| `student-profile-skills.html` | Three skill categories, certifications, projects | `GET/PUT /student/skills`; CRUD `/student/certifications`, `/student/projects` | student_skills, student_certifications, student_projects |
| `student-profile-resume.html` | Upload, replace, inspect, download and delete own PDF | `GET/POST/DELETE /student/resume`; `GET /student/resume/file` | student_resumes, private file storage |
| `student-opportunities.html` | Search/filter active listings, eligibility, save/unsave, apply | `GET /student/opportunities`; `GET /student/opportunities/{id}`; `GET /student/saved-opportunities`; `POST/DELETE /student/saved-opportunities/{id}` | job_opportunities, student_profiles, student_saved_opportunities |
| `student-application-confirmation.html` | Load applicant/profile/resume and submit application | `GET /student/profile`; `GET /student/academics`; `GET /student/resume`; `GET/POST /student/applications` | applications, application_status_history |
| `student-application-success.html` | Read submitted application reference/status | `GET /student/applications` | applications, job_opportunities |
| `student-applications.html` | Real list, search/filter/sort and status | `GET /student/applications` | applications, job_opportunities, application_status_history |
| `student-application-details.html` | Individual owned application and ordered status timeline | `GET /student/applications`; `GET /student/applications/{id}` | applications, job_opportunities, application_status_history |
| `student-dashboard.html` | Database totals, recent applications and notices, open jobs and deadlines | `GET /student/dashboard`; `GET /student/profile`; `GET /student/opportunities`; `GET /student/skills`; `GET /student/resume` | student_profiles, student_skills, student_resumes, applications, job_opportunities, notifications |
| `student-notifications.html` and shell header | Own notifications, unread count, mark one/all read | `GET /student/notifications`; `GET /student/notifications/unread-count`; `PATCH /student/notifications/{id}/read`; `POST /student/notifications/read-all` | notifications |
| `student-settings.html` | Account information, notification preferences, current-password change, confirmed delete | `GET /student/settings`; `PUT /student/settings/profile`; `PUT /student/settings/preferences`; `PUT /student/settings/password`; `DELETE /student/account` | users, student_profiles |

## Student-facing status translation

The shared TPO status values are preserved. Responses map `Under Review` to `Assessment`, `Shortlisted` to `Interview`, and `Selected` to `Offer`; `source_status` keeps the shared source value available for integration diagnostics. Status history applies the same mapping. Students have no status update endpoint. They may withdraw only `Applied` or `Assessment`, and the API appends a shared history record.

## Database availability

There was no `backend/.env` or configured database URL. A read-only local MySQL CLI connection using the default root account was denied (`1045`, no password). The migration was not applied. The SQLAlchemy TPO models and API service establish the checked-in schema contract; actual shared database column/index differences remain unverified until a provisioned test connection is supplied.
