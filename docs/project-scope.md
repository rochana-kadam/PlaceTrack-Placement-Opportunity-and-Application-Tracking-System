# PlaceTrack Project Scope

**Status:** Working scope based on the repository implementation and documentation  
**Product:** PlaceTrack placement tracking platform

## 1. Purpose

PlaceTrack supports a college or institution in coordinating campus recruitment. It gives students a place to maintain their placement profile, find and apply to opportunities, and follow their application progress. Training and Placement Officers (TPOs) manage recruitment data and placement operations, while placement coordinators handle work assigned to them.

## 2. Goals

- Maintain a shared, reliable view of students, companies, opportunities, applications, interviews, and placement outcomes.
- Give each user role access to the workflows and records it is responsible for.
- Reduce manual placement administration with filtering, bulk student import, reporting, notifications, and CSV exports.
- Preserve application status history and administrative audit records for traceability.

## 3. Users and roles

- **Student:** Registers and manages their profile, academic record, skills, certifications, projects, photo, and resume; browses and saves eligible opportunities; applies and tracks applications; views interviews and notifications; contacts support; manages account settings.
- **TPO:** Oversees placement activity; manages companies, opportunities, drives, student records, applications and status changes; assigns coordinators; reviews reports, notifications, settings, and audit history.
- **Placement coordinator:** Works with assigned opportunities and related applications; reviews applicants, updates permitted application stages, schedules and manages interviews, responds to assigned support work, and views scoped analytics and notifications.

## 4. Functional scope

### Student experience

- Student registration, login, password recovery, and role-protected sessions.
- Profile and academic information, skills, certifications, projects, profile photo, and PDF resume management.
- Opportunity discovery with search and filters, opportunity details and eligibility information, and saved opportunities.
- Application submission, application details and status history, permitted withdrawal, and interview listing.
- Student dashboard, notifications, support tickets and replies, preferences, password changes, and account deactivation.

### TPO administration

- Placement dashboard and global search.
- Company, campus drive, opportunity, student, and application administration.
- Opportunity verification, publication/status management, coordinator assignment, and expiry handling.
- Single and bulk application status updates, student CSV onboarding, and filtered exports.
- Placement reports and analytics, notifications, account settings, and searchable/exportable audit logs.

### Coordinator operations

- Assignment-scoped dashboard, analytics, opportunities, applicants, and application exports.
- Applicant profile and resume review; allowed status transitions and student notifications.
- Interview scheduling, rescheduling, results, and interview history.
- Assigned support queue, notifications, profile, preferences, and institutional account deletion request workflow.

### Platform and data

- FastAPI backend with versioned `/api/v1` routes and a vanilla HTML/CSS/JavaScript frontend.
- Shared SQLAlchemy data model and MySQL 8+ deployment target for users, profiles, opportunities, applications, statuses, and notifications.
- Role-based access control, student record ownership checks, coordinator assignment scoping, file validation, and audit/history records.
- Database migrations, local setup documentation, API contract, and automated backend/frontend checks.

## 5. Out of scope for this repository scope

- Native iOS or Android applications.
- A separate employer or recruiter portal.
- Automated job matching or ranking beyond the eligibility and filtering behavior already implemented.
- Guaranteed email/SMS delivery, calendar-provider integration, or a background notification delivery service. Password reset currently exposes a local development link in server logs unless delivery is configured.
- Production hosting, institutional onboarding, production data migration, or operational support services.

## 6. Deliverables

- Student, TPO, and coordinator web workflows and corresponding API routes.
- Shared database models and ordered SQL migrations.
- API contract, module guides, compatibility/deployment documentation, and this scope document.
- Automated tests for implemented API and frontend behavior, with deployment verification performed in the target environment.

## 7. Constraints and assumptions

- MySQL 8+ is the intended deployment database; automated backend tests use isolated SQLite and do not prove MySQL compatibility.
- TPO and student modules depend on the same shared database and status vocabulary.
- Access requires a valid role-appropriate token; file uploads are limited and validated by type/content.
- Institutional requirements, data retention periods, privacy notices, and production service-level targets must be supplied by the deploying institution.
- Coordinator endpoints and UI exist in this checkout; verify their operational behavior and integration against the target deployment before release.

## 8. Acceptance criteria

1. Each supported role can complete its documented workflows and cannot access records outside its authorization scope.
2. Student application actions preserve the shared status model and history; coordinator/TPO changes are recorded and communicated through the platform notifications supported by the application.
3. TPO and coordinator lists, reports, and exports respect their filters and access scope.
4. File upload and download paths enforce ownership and supported file constraints.
5. Backend and frontend checks pass in the project environment, and migrations are rehearsed against a disposable MySQL clone matching the intended deployment schema.
6. The deployed frontend can reach the configured API and the API readiness endpoint reports healthy.

## 9. Known release risks and follow-up

- MySQL migration and integration behavior needs verification on a disposable clone of the actual shared schema before deployment.
- Browser end-to-end behavior should be checked in the target browser and hosting setup; mocked frontend tests do not cover layout, focus, or real navigation.
- Confirm institutional policy for account deactivation, application-history retention, notification preferences, and coordinator account requests.
- Configure and verify production password-reset delivery and any required notification delivery before relying on those channels.

## 10. Scope change process

Changes that add a user role, workflow, data entity, external integration, or deployment obligation should update this document and the relevant API contract, module guide, and acceptance criteria. Resolve ownership, security, and data-retention effects as part of that change.
