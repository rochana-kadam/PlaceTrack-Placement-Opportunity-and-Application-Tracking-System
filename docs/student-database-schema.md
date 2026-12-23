# Student database schema

Student services share the checked-in TPO tables: `users`, `student_profiles`, `job_opportunities`, `applications`, `application_status_history`, and `notifications`. No parallel opportunity, user, application, history, or notification table is created.

Migration `backend/migrations/001_student_module.sql` adds the profile contact/photo columns and these normalized student-owned tables, all with foreign keys to `student_profiles` and cascade deletion:

- `student_skills`: unique student/skill, categorized for the existing UI groups.
- `student_academic_details`: one row per profile, JSON fields preserve the detailed existing education form; canonical percentages, program, year and backlog count are synchronized to existing `student_profiles` columns used by TPO eligibility/reporting.
- `student_certifications`: name, issuer, issue/expiry dates and credential URL.
- `student_projects`: name, description, technologies and project URL.
- `student_resumes`: one resume per profile, generated storage key and upload time.
- `student_saved_opportunities`: unique student/opportunity join table.

Private resume and profile photo files are stored under `backend/uploads`, named with random keys, and served only through authenticated ownership-checked routes. Files are not stored as arbitrary paths from clients.

## Schema compatibility limitation

The migration has not been run. The repository has no `backend/.env`, SQL dump, configured test MySQL connection or credentials. A read-only attempt to connect to local MySQL as root without a password was denied. The migration was compared to the checked-in TPO ORM models, but that does not prove the live shared database has the same table names, column definitions, existing constraints or indexes. Review `SHOW CREATE TABLE` and `information_schema` on an isolated schema cloned from the shared TPO database before applying the ALTER/CREATE statements. Do not point tests or migration experiments at the shared or production database.

The API does not call SQLAlchemy `create_all()` at startup. This prevents a partial model from silently creating tables beside an incompatible shared schema. Tests explicitly create their isolated SQLite schema. The application requires an externally provisioned, verified schema.

Migration 001 now checks that `student_profiles` and `job_opportunities` exist as InnoDB tables and that each referenced `id` is a primary key with signed `INT` type. These are compatibility gates matching the checked-in SQLAlchemy `Integer` FK declarations; the live TPO schema is still unknown. Profile columns are added only when absent and new module tables use `CREATE TABLE IF NOT EXISTS`. It does not reconcile an existing same-named table with the wrong definition, so inspect all such tables before rerunning after a partial migration.

Student account deletion is a soft deactivation: `users.is_active` becomes false and `deletion_requested` true. Profiles, applications and application history remain intact. No shared history FK is altered. Hard deletion/anonymization policy remains a TPO/data-owner decision.
