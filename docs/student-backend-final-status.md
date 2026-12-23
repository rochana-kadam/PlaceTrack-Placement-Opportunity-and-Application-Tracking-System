# PlaceTrack Student Backend Final Status

## Overall

The Student backend is functional under the isolated SQLite test suite and has focused fixes for application display/status behavior. **MySQL integration is not verified**: tests used in-memory SQLite, and no disposable MySQL clone was available or used. Do not treat this report as a MySQL deployment sign-off.

Student operations do not modify TPO-owned opportunities or company records, do not change a user's role, and do not allow students to set TPO statuses. A student may withdraw only an allowed application, which writes the shared `Withdrawn` status and an application-history row. Account deactivation keeps the user, profile, applications, and history rows.

## Completed and tested features

| Feature | Status and evidence |
|---|---|
| Registration/login | **Tested:** student registration creates a student role, duplicate email returns 409, protected endpoints reject anonymous access. Shared login and TPO authentication tests pass. |
| Profile and academics | **Tested:** profile/academic API persistence and student scoping. |
| Profile photo | **Tested:** valid PNG upload/retrieval, invalid image rejection, and cross-student privacy. 2 MiB limit is implemented; oversize-photo boundary was not separately tested in this run. |
| Skills | **Tested:** category replace, add/delete, profile JSON synchronization and persisted normalized rows. |
| Certifications/projects | **Tested:** backend list/create/update/delete routes and ownership scoping. Student profile page now exposes API-backed create/edit/delete for both resources using a focused dialog; real-browser rendering has not been exercised. |
| Resume | **Tested:** upload, replace, download, delete, bad extension/content rejection, >5 MiB rejection, and cross-student access denial. |
| Opportunities | **Tested:** filtering and student-facing eligibility/list behavior. Student routes read TPO opportunity data; no student route writes opportunity/company records. |
| Saved opportunities | **Tested:** save/list/unsave and persistence. |
| Applications/details | **Tested:** apply, duplicate rejection, details and owner checks. The details page accepts numeric application IDs and application codes in its query string; current list/notification links use application codes and the page resolves them from the authenticated student's application list. |
| Status mapping/history | **Tested:** TPO `Under Review` → student `Assessment`, `Shortlisted` → `Interview`, and `Selected` → `Offer`; history remains chronological with ID tie-break ordering. |
| Withdrawal | **Tested:** `Applied`, raw TPO `Under Review`, and student-mapped `Assessment` may be withdrawn. Later `Interview` stage withdrawal returns 409. Application details now displays a confirmation-based withdraw control only for permitted statuses and calls the numeric application-ID endpoint; Node mocked-DOM coverage verifies the request and redirect. |
| Dashboard | **Tested:** totals and mapped buckets; a focused regression test confirms `Under Review`, `Shortlisted`, and `Selected` contribute to the correct student counts. |
| Notifications | **Tested:** creation through application/TPO status paths, list, unread count, mark one/all read. Ownership is checked. |
| Settings | **Tested:** account settings response excludes password hash, current-password verification/change, notification preference persistence and camelCase UI alias mapping to shared snake_case keys, and account deactivation. Student-specific preference keys are mapped without modifying shared TPO code. |
| Account deactivation | **Tested:** inactive account cannot use its token; profile/application/history records remain. No shared data is physically deleted. |

## API endpoints reviewed

The Student router in `backend/app/routers/student.py` was reviewed. Public/shared authentication routes are in `backend/app/routers/auth.py`.

- `POST /api/v1/auth/register`; `POST /api/v1/auth/login`; `GET /api/v1/auth/me`; `POST /api/v1/auth/logout`
- `GET, PUT /api/v1/student/profile`
- `POST, GET /api/v1/student/profile/photo`
- `GET, PUT /api/v1/student/academics`
- `GET, PUT, POST /api/v1/student/skills`; `DELETE /api/v1/student/skills/{skill_id}`
- `GET, POST /api/v1/student/certifications`; `PUT, DELETE /api/v1/student/certifications/{item_id}`
- `GET, POST /api/v1/student/projects`; `PUT, DELETE /api/v1/student/projects/{item_id}`
- `POST, GET /api/v1/student/resume`; `GET /api/v1/student/resume/file`; `DELETE /api/v1/student/resume`
- `GET /api/v1/student/opportunities`; `GET /api/v1/student/opportunities/{opportunity_id}`
- `GET /api/v1/student/saved-opportunities`; `POST, DELETE /api/v1/student/saved-opportunities/{opportunity_id}`
- `GET, POST /api/v1/student/applications`; `GET /api/v1/student/applications/{application_id}`; `PATCH /api/v1/student/applications/{application_id}/withdraw`
- `GET /api/v1/student/notifications`; `GET /api/v1/student/notifications/unread-count`; `PATCH /api/v1/student/notifications/{notification_id}/read`; `POST /api/v1/student/notifications/read-all`
- `GET /api/v1/student/dashboard`
- `GET /api/v1/student/settings`; `PUT /api/v1/student/settings/profile`; `PUT /api/v1/student/settings/preferences`; `PUT /api/v1/student/settings/password`; `DELETE /api/v1/student/account`

Request/response schemas for these routes are defined inline in `backend/app/routers/student.py`. `backend/app/schemas/student.py` is used for TPO student management, not as the Student frontend's dedicated schema module. There is no separate Student service module; Student persistence is implemented in the router using the shared SQLAlchemy models and `student_assets.py`.

## Bugs found and fixed

1. `frontend/js/pages/student-application-details.js` referenced an undefined `opportunity` object while rendering the company mark. It now derives initials from the API company name. A Node runtime regression test covers this page render.
2. `frontend/js/pages/student-applications.js` counted Interview as “Under Review” and counted only the unmapped `Shortlisted` literal for its shortlist card. It now counts Assessment/Under Review, Interview/Shortlisted, and Offer/Selected in the corresponding buckets.
3. `backend/app/routers/student.py` did not allow raw TPO status `Under Review` in withdrawal checks even though the student status map presents it as `Assessment`. The withdrawal policy now permits both spellings plus Assessment.
4. Dashboard aggregation omitted raw `Shortlisted` because it counted only `Interview`, and used separate raw/mapped checks for related stages. It now aggregates through the student status mapping.
5. Student history ordering used timestamp alone via the relationship. The Student response now orders by `created_at`, then history ID for deterministic ties.

No shared model, TPO service, TPO router, Coordinator router, frontend HTML, or styling was changed.

## Access control and shared-module protection

- Student data routes require a valid active-user JWT and enforce `role == "student"` through `student_profile()`; per-record routes compare resource ownership.
- TPO and Coordinator-role users receive 403 on Student profile/settings routes. The Coordinator-role test also confirms the TPO dashboard's `require_tpo` gate rejects that role.
- Student registration assigns role `student`; no public payload role is accepted.
- Student application status updates are not exposed. The only student status mutation is permitted withdrawal; application submission and withdrawal both append history.
- Opportunity/company data is read-only through Student routes.
- Deactivation sets `is_active=False` and `deletion_requested=True`, preserving application and status history records.
- Upload routes check ownership before writing, validate resume extension/MIME/PDF signature and size, and validate profile-photo format/signature/dimensions and size.
- SQLAlchemy ORM expressions are used for request data. Database write exceptions go through rollback helpers; MySQL transaction/concurrency behavior remains untested.

## TPO and Coordinator regression results

- **TPO:** Existing authentication, dashboard/report, opportunity, drive, application/status/history/resume, notifications/settings, company/search/audit tests ran in the complete suite and passed. Student-specific status tests also call TPO status updates to verify Student mapping and dashboard behavior.
- **Coordinator:** This backend has no separate Coordinator router mounted in `backend/app/main.py`, so there is no Coordinator API suite to run. A Coordinator-role user was added in the isolated test and was rejected by Student endpoints and the TPO dashboard gate. This verifies role isolation, not a separate Coordinator workflow.
- No TPO or Coordinator implementation was changed.

## Tests and checks

- `backend/.venv/Scripts/python.exe -m compileall -q app tests` — **passed**.
- `backend/.venv/Scripts/python.exe -m pytest -q` from `backend` — **24 passed, 0 failed**. This includes Student, auth and TPO tests. One Starlette/httpx deprecation warning was reported by the installed test client.
- `node --test frontend/tests/*.test.js` — **2 passed, 0 failed**, including withdraw action endpoint and numeric ID behavior.
- `node --check` over all `frontend/js/**/*.js` and the new Node test — **passed**.
- `git diff --check` — **passed**; Git emitted only existing LF/CRLF conversion warnings.
- An initial focused backend run had two failing assertions: the dashboard assertion ignored seeded baseline counts, and the history tie assertion expected insertion order opposite the explicit ID tie-breaker. The tests were corrected to account for those semantics; the final full suite passed.

All automated backend tests use the isolated in-memory SQLite fixture in `backend/tests/conftest.py`. **MySQL integration testing was not run**; no disposable MySQL clone was used. The existing MySQL structure export is not a runtime test.

The profile skills page now offers add/edit/delete for certifications and projects through the existing Student APIs. A real-browser E2E pass remains unperformed because no browser automation configuration or package is present in this checkout.

## Remaining issues

1. Run a disposable MySQL clone test for migration compatibility, transaction/constraint races, JSON serialization, UTC `DATETIME` round trips, and database collation/index behavior before shared deployment.
2. No real-browser E2E run was performed because the repository has no Playwright/Selenium configuration or installed browser automation package. JavaScript syntax checks and Node mocked-DOM tests passed.

## Exact files modified for this finalization

- `backend/app/routers/student.py`
- `backend/tests/test_student_module.py`
- `frontend/js/pages/student-profile-skills.js`
- `frontend/pages/student-profile-skills.html`
- `frontend/css/pages/student-profile-skills.css`
- `frontend/js/pages/student-application-details.js`
- `frontend/pages/student-application-details.html`
- `frontend/css/pages/student-application-details.css`
- `frontend/js/pages/student-applications.js`
- `frontend/tests/student-application-details.test.js`
- `docs/student-backend-final-status.md`
- `docs/student-module-completion-report.md`
