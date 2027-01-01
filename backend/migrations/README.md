# PlaceTrack MySQL Migrations

Apply migrations in numeric order against a UTF-8 (`utf8mb4_unicode_ci`) MySQL 8+ schema (`placetrack`):

1. `000_baseline.sql` — Shared users, companies, job opportunities, campus drives, applications, status history, notifications, and audit logs.
2. `001_student_module.sql` — Student skills, certifications, academic details, projects, resumes, and saved opportunities.
3. `002_coordinator_module.sql` — Coordinator assignments, interviews, interview history, support tickets, messages, and ticket history.
4. `003_add_work_mode.sql` — Additive `work_mode` column (`On-site` default) on `job_opportunities`.
5. `004_admin_invites.sql` — Additive `role_invites` and `staff_profiles` tables for Admin staff onboarding (run manually after reviewing/backing up shared databases).

All `001`–`004` scripts use defensive `information_schema` checks so re-running them on already-migrated databases is safe and idempotent.
