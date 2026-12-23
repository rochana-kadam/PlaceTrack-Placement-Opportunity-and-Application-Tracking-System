# PlaceTrack Student Module MySQL Compatibility Review

**Scope:** Static review of the checked-in SQLAlchemy models, `backend/migrations/001_student_module.sql`, connection configuration, request transaction patterns, and startup behavior. No database connection or migration was performed. The live TPO database schema is not present in this repository, so the checked-in TPO ORM is the only available baseline; it is not proof of live compatibility.

> **Follow-up status (2026-12-22):** The implementation changes supersede initial findings where marked. Startup no longer creates schema or seeds demo records; account deletion now deactivates rather than physically deleting; redundant indexes were removed from the student ORM and migration; and student-router commits rollback on exceptions. Migration 001 conditionally adds profile columns/creates student tables, and its preflight requires shared parent tables to be InnoDB with signed `INT` primary IDs. It still has no migration ledger and cannot repair an incompatible pre-existing student table. No live schema has been inspected and no migration was applied.

## Executive findings

The code has a MySQL path through SQLAlchemy and PyMySQL (`mysql+pymysql://...`), and the migration uses MySQL/InnoDB syntax. SQLite tests do not establish compatibility with the existing shared MySQL schema. Before integration, verify all existing shared tables, storage engines, signed integer key types, indexes, constraints, collations and data.

High priority items:

1. Migration 001 is now rerunnable after a completed compatible run. It conditionally adds profile columns and creates student tables, and stops unless the existing parent tables are InnoDB with signed `INT` primary IDs. It cannot repair incompatible same-named student tables; inspect before rerun after partial execution.
2. Existing shared-table definitions are not migrated by this file. The ORM expects a broad set of columns in `users`, `student_profiles`, `job_opportunities`, `applications`, `application_status_history`, and `notifications`; the migration adds only six `student_profiles` columns.
3. Redundant indexes on academic details, resumes, skills, and saved opportunities were removed from the student models and migration where the unique key already begins with `student_id`.
4. The shared application-history `changed_by` FK is unchanged. Student account deletion now performs soft deactivation so application/history rows and their attribution remain intact. Hard deletion/anonymization is still a data-owner decision.
5. The API no longer calls `create_all()` or runs demo seeding on startup. Explicit schema provisioning is required.
6. Student router commits now use a rollback-on-error wrapper. Resume/profile-photo file cleanup follows successful DB commits; cross-resource file/DB atomicity still requires operational monitoring/reconciliation.

## Connection and MySQL operation

`backend/app/core/config.py` reads `DATABASE_URL` from `.env` (relative to the working directory) and currently defaults to SQLite. `backend/app/core/database.py` calls `create_engine` with `pool_pre_ping=True`, adds `check_same_thread=False` only for SQLite, and uses a normal SQLAlchemy `Session` per request. No MySQL-only engine options, isolation configuration, timezone setup, or startup connectivity guard are configured.

`backend/.env.example` gives a PyMySQL URL with `charset=utf8mb4`. `pymysql` and `cryptography` are requirements. The app can use MySQL if the URL, server, schema, driver and schema are correct; this review did not exercise a MySQL connection. Use a restricted app account, TLS where the DB is remote, a non-default secret, and a dedicated migration account/process where appropriate.

`backend/app/main.py` does not create schema or run `seed_initial_data` at startup. `create_all()` remains in the isolated test fixture only. The target schema must be provisioned before the API starts.

## Expected schema from checked-in ORM

Column types below describe SQLAlchemy intent. MySQL maps `Integer` to signed `INT` by default, `Boolean` to a small integer representation, `Float` to floating point, `DateTime(timezone=True)` to `DATETIME` without timezone storage, and SQLAlchemy `JSON` to MySQL JSON on supported versions. Confirm actual generated/legacy definitions rather than assuming those mappings.

### Shared with TPO

These tables are consumed by both modules and must not be duplicated:

| Table | Student Module expectation | TPO/shared usage |
|---|---|---|
| `users` | `id`, `name`, `email`, `password_hash`, `role`, `contact_number`, `institution`, `is_active`, `deletion_requested`, `notification_preferences` JSON, `admin_preferences` JSON, `created_at`. `email` unique. | Student/TPO/coordinator accounts and notification ownership. Role is a string, not a role FK. |
| `student_profiles` | `id`, `user_id` unique FK to users, `student_code` unique, `course`, `academic_year`, `current_semester`, `tenth_school`, `tenth_pct`, `twelfth_college`, `twelfth_pct`, `grad_college`, `grad_pct`, `backlogs`, `skills` JSON, `resume_filename`, `is_eligible`, `placement_status`, `placed_company`, `placed_month`, `created_at`, plus migration-added `gender`, `city`, `linkedin_url`, `github_url`, `portfolio_url`, `profile_photo_storage`. | Identity and eligibility fields used by TPO search, student management and reports. |
| `job_opportunities` | `id`, `company_id` FK, `company_name`, `title`, `description`, `job_type`, `location`, `salary_package`, `deadline`, `external_link`, `instructions`, `status`, `min_10th_pct`, `min_12th_pct`, `min_grad_pct`, `eligible_courses` JSON, `required_skills` JSON, `additional_requirements`, `is_verified`, `created_by`, `created_at`, `updated_at`. | TPO owns creation/editing and status. Student module reads it and stores saved references. |
| `applications` | `id`, unique `application_code`, `student_id` FK to profile, `job_id` FK to opportunities, `status`, `applied_at`, `updated_at`; unique `(student_id, job_id)` constraint. | Shared application record and TPO status workflow. TPO status values in code include `Applied`, `Under Review`, `Shortlisted`, `Assessment`, `Interview`, `Selected`, `Rejected`, `Withdrawn`. |
| `application_status_history` | `id`, `application_id` FK, `status`, `remarks`, nullable `changed_by` FK to users, `created_at`. | Shared immutable status timeline. Student-facing aliases are response-only. |
| `notifications` | `id`, `user_id` FK, `title`, `message`, `category`, nullable `action_label`, nullable `action_target`, `is_read`, `created_at`. | TPO and student notification rows share user ownership. |

`companies` is also a shared TPO table and is referenced by `job_opportunities.company_id`, but Student Module queries use the denormalized `job_opportunities.company_name`. Its ORM expectation is `id`, unique `name`, `industry`, `website`, `created_at`. The student migration must not create/alter it.

### New tables in migration

| Table | Columns and constraints | Parent / delete behavior |
|---|---|---|
| `student_skills` | `id` PK; `student_id`; `skill_name`; `category`; unique `(student_id, category, skill_name)`; index on student. | `student_profiles(id)` `ON DELETE CASCADE` |
| `student_academic_details` | `id` PK; `student_id` unique; `details` JSON non-null; student index. | `student_profiles(id)` cascade |
| `student_certifications` | `id` PK; `student_id`; `name`; `issuer`; nullable `issue_date`, `expiry_date`; `credential_url`; student index. | `student_profiles(id)` cascade |
| `student_projects` | `id` PK; `student_id`; `name`; `description`; `technologies`; `project_url`; student index. | `student_profiles(id)` cascade |
| `student_saved_opportunities` | `id` PK; `student_id`; `opportunity_id`; unique pair; indexes on both IDs. | Profile cascade; `job_opportunities(id)` cascade |
| `student_resumes` | `id` PK; `student_id` unique; `file_name`; unique `storage_name`; `uploaded_at`; student index. | `student_profiles(id)` cascade |

### Foreign key graph

```text
users 1--1 student_profiles (student_profiles.user_id, CASCADE)
users 1--* notifications (notifications.user_id, CASCADE)
users 1--* application_status_history (changed_by, default RESTRICT/NO ACTION)
student_profiles 1--* applications (CASCADE)
job_opportunities 1--* applications (RESTRICT)
applications 1--* application_status_history (CASCADE)
student_profiles 1--* student_skills / certifications / projects / resumes (CASCADE)
student_profiles 1--1 student_academic_details (CASCADE)
student_profiles *--* job_opportunities via student_saved_opportunities (both CASCADE)
```

The FK actions only apply if the live MySQL tables use InnoDB and actual FK definitions match. SQLAlchemy ORM cascades do not prove database FK actions. Also, the StudentProfile ORM relationship declares `applications` delete-orphan, but does not declare ORM relationships for skills/certifications/projects/resumes/saves; their database FKs provide cleanup only if they exist and are enforced.

## Model-to-migration comparison

For the six new tables, migration columns/types/defaults and names broadly match `backend/app/models/student_assets.py`. Explicit SQL `AUTO_INCREMENT`/PK corresponds to SQLAlchemy integer PK. `student_academic_details.details` is JSON in both. `student_resumes.uploaded_at` is non-null in migration; model supplies a Python-side timestamp default, so ORM inserts populate it, but direct SQL writers must supply it.

Index differences/redundancies:

- `student_academic_details.student_id` and `student_resumes.student_id` each use one unique index, with no redundant secondary index.
- `student_skills` and `student_saved_opportunities` omit a secondary student index because their composite unique key starts with `student_id`.
- For the other student-owned tables the student index and FK are aligned. MySQL normally creates/requires an index for an FK, but explicit indexes are fine if names and definitions do not collide with pre-existing ones.
- Migration index names are explicitly `ix_*`; SQLAlchemy naming may differ unless metadata naming conventions are configured. Check for name collisions before running.
- The migration has conditional profile-column checks and `CREATE TABLE IF NOT EXISTS`, but no migration ledger/version table. It is rerunnable after success but cannot repair partially created/incompatible tables. MySQL DDL commonly implicitly commits, so the script is not an atomic rollback unit.

The migration adds six profile fields but does not define the existing base `student_profiles` table. The ORM expects all columns in the shared-table inventory above. It also does not add any shared application uniqueness/index/FK changes, so it assumes those already exist. In particular, inspect existing unique `(student_id, job_id)`, application code uniqueness, and all shared FKs.

## Compatibility and integrity risks

### MySQL-specific checks

- **Server version:** JSON columns require a MySQL version that supports native JSON (MySQL 5.7.8+; use a currently supported server release). MariaDB compatibility is not guaranteed merely because the URL works; JSON is commonly an alias and behavior differs.
- **FK types:** Every referencing/referenced integer must match signedness and size. The migration hardcodes signed `INT`; inspect `student_profiles.id` and `job_opportunities.id`. FK columns also need compatible character set/collation for string FKs (none in new tables).
- **Storage engine:** All parent and child tables must be InnoDB for FK enforcement/cascades. `CREATE TABLE` specifies InnoDB only for new tables; `ALTER TABLE student_profiles` preserves its current engine.
- **Charset/collation:** New tables explicitly use `utf8mb4` without a collation. Existing tables may use another charset/collation; choose a consistent server-compatible collation and verify existing strings/indexes. The alter does not change the parent table charset.
- **Identifier/index limits:** Current declared string lengths are below common InnoDB index limits for utf8mb4, but existing indexed strings and server row format/version still need checking. New unique indexes concern integer/string combinations; `storage_name` is `VARCHAR(255)` unique and is near 1020 bytes at utf8mb4, within modern InnoDB limits but can fail on legacy configurations.
- **Datetime/timezone:** MySQL `DATETIME` does not retain timezone data, even though Python columns declare `timezone=True`. The app uses UTC timestamps but PyMySQL returns naive datetimes. Align storage convention and API serialization; test it on the target server.
- **DDL behavior:** `ALTER TABLE` and `CREATE TABLE` can lock or rebuild tables and implicitly commit. Run during a planned window after backup/restore rehearsal; do not expect a transaction rollback to undo partial DDL.
- **Case/collation:** MySQL default collations may be case-insensitive. Existing unique email or student code behavior may differ from SQLite; verify collation and duplicate/case-variant data.
- **Startup:** `create_all()` is not a migration runner and is no longer called by API startup. Seed service is not invoked during normal startup.

### Data integrity / transaction handling

- Application submission correctly groups application, initial history and notification in one SQLAlchemy commit and catches `IntegrityError` for a duplicate race; the unique constraint is essential. Verify that exact constraint exists in MySQL.
- Student-router commits use a rollback-on-error helper; application submission still maps duplicate integrity errors to HTTP 409. MySQL concurrency behavior remains unverified.
- Resume replacement writes a filesystem object before DB commit and cleans it on failure; old files are removed after commit. Profile photo replacement and resume deletion now use the same order. DB and filesystem cannot share an atomic transaction, so a process crash can still orphan files; account deactivation retains uploaded files.
- Existing TPO status update plus status history/notifications should be checked for one transaction and uniqueness/status constraints; this review is focused on schema compatibility, not a full TPO workflow audit.
- `changed_by` is nullable but has no explicit `ON DELETE SET NULL`. Student-generated history sets it to the student user ID. Agree a retention policy and verify account deletion against populated history before allowing deletion.
- Unique constraints protect duplicates, but skills uniqueness is case-sensitive/case-insensitive according to MySQL collation. API prechecks lower-case skill names, while migration uniqueness may follow table collation.
- No DB checks constrain percentages, dates or status vocabulary; validation currently resides in application code. If TPO uses other status spellings, student mapping alone cannot repair inconsistent DB values.

## Required changes / decisions before integration

1. Obtain a schema-only dump or run the verification queries below on the target using read-only credentials. Record MySQL version, `SHOW CREATE TABLE` output and representative counts.
2. Confirm shared TPO table names and every expected column/type/nullability/default/index/FK against the ORM inventory. Resolve differences with the TPO owner before changing shared definitions.
3. Verify/establish `UNIQUE applications(student_id, job_id)` after checking duplicates; do not add it blindly. Confirm all status history and notification columns used by both modules.
4. Keep soft deactivation unless the TPO/data owner approves a shared history-retention migration.
5. Inspect any existing student-owned tables before migration; `IF NOT EXISTS` does not reconcile their shape. Add version tracking in the deployment migration system before production rollout.
6. Startup seeding and `create_all()` have been removed; continue explicit migration orchestration.
7. Test duplicate/concurrent writes and read/write behavior against MySQL/InnoDB after an isolated clone is available.
9. Rehearse against a restored clone of the target schema/data, with backup and measured lock duration. Validate row counts and application behavior before production.
10. Add MySQL integration tests using a disposable, separate MySQL schema/database. SQLite in-memory tests do not validate MySQL DDL, JSON, FK enforcement, collation, locking, or timezone behavior.

## Read-only SQL verification queries

Run with a read-only account connected to the intended schema. These queries do not alter data. Substitute the schema name only after confirming the target.

```sql
SELECT VERSION() AS mysql_version, DATABASE() AS current_schema,
       @@character_set_database AS database_charset,
       @@collation_database AS database_collation,
       @@default_storage_engine AS default_engine;

SHOW CREATE TABLE users;
SHOW CREATE TABLE student_profiles;
SHOW CREATE TABLE companies;
SHOW CREATE TABLE job_opportunities;
SHOW CREATE TABLE applications;
SHOW CREATE TABLE application_status_history;
SHOW CREATE TABLE notifications;
```

List actual columns and definitions for shared tables:

```sql
SELECT TABLE_NAME, ORDINAL_POSITION, COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE,
       COLUMN_DEFAULT, EXTRA, CHARACTER_SET_NAME, COLLATION_NAME
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN ('users','student_profiles','companies','job_opportunities',
                     'applications','application_status_history','notifications')
ORDER BY TABLE_NAME, ORDINAL_POSITION;
```

List engines/collations and current tables:

```sql
SELECT TABLE_NAME, ENGINE, TABLE_COLLATION, TABLE_ROWS
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN ('users','student_profiles','companies','job_opportunities',
                     'applications','application_status_history','notifications',
                     'student_skills','student_academic_details','student_certifications',
                     'student_projects','student_saved_opportunities','student_resumes')
ORDER BY TABLE_NAME;
```

List indexes and constraints:

```sql
SELECT TABLE_NAME, INDEX_NAME, NON_UNIQUE, SEQ_IN_INDEX, COLUMN_NAME, INDEX_TYPE
FROM information_schema.STATISTICS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN ('users','student_profiles','job_opportunities','applications',
                     'application_status_history','notifications','student_skills',
                     'student_academic_details','student_certifications','student_projects',
                     'student_saved_opportunities','student_resumes')
ORDER BY TABLE_NAME, INDEX_NAME, SEQ_IN_INDEX;

SELECT kcu.TABLE_NAME, kcu.CONSTRAINT_NAME, kcu.COLUMN_NAME,
       kcu.REFERENCED_TABLE_NAME, kcu.REFERENCED_COLUMN_NAME,
       rc.UPDATE_RULE, rc.DELETE_RULE
FROM information_schema.KEY_COLUMN_USAGE AS kcu
LEFT JOIN information_schema.REFERENTIAL_CONSTRAINTS AS rc
  ON rc.CONSTRAINT_SCHEMA = kcu.CONSTRAINT_SCHEMA
 AND rc.CONSTRAINT_NAME = kcu.CONSTRAINT_NAME
 AND rc.TABLE_NAME = kcu.TABLE_NAME
WHERE kcu.CONSTRAINT_SCHEMA = DATABASE()
  AND kcu.REFERENCED_TABLE_NAME IS NOT NULL
ORDER BY kcu.TABLE_NAME, kcu.CONSTRAINT_NAME, kcu.ORDINAL_POSITION;
```

Check duplicate application pairs and duplicate unique candidate values before adding/validating constraints:

```sql
SELECT student_id, job_id, COUNT(*) AS row_count
FROM applications GROUP BY student_id, job_id HAVING COUNT(*) > 1;

SELECT email, COUNT(*) AS row_count FROM users GROUP BY email HAVING COUNT(*) > 1;
SELECT student_code, COUNT(*) AS row_count
FROM student_profiles GROUP BY student_code HAVING COUNT(*) > 1;
```

Check orphans before relying on FKs (each should return zero rows):

```sql
SELECT sp.id FROM student_profiles AS sp
LEFT JOIN users AS u ON u.id = sp.user_id WHERE u.id IS NULL;
SELECT a.id FROM applications AS a
LEFT JOIN student_profiles AS sp ON sp.id = a.student_id WHERE sp.id IS NULL;
SELECT a.id FROM applications AS a
LEFT JOIN job_opportunities AS j ON j.id = a.job_id WHERE j.id IS NULL;
SELECT h.id FROM application_status_history AS h
LEFT JOIN applications AS a ON a.id = h.application_id WHERE a.id IS NULL;
SELECT n.id FROM notifications AS n
LEFT JOIN users AS u ON u.id = n.user_id WHERE u.id IS NULL;
```

Inspect actual status vocabulary and history attribution before student integration/deletion changes:

```sql
SELECT status, COUNT(*) AS row_count FROM applications GROUP BY status ORDER BY status;
SELECT status, COUNT(*) AS row_count
FROM application_status_history GROUP BY status ORDER BY status;
SELECT COUNT(*) AS histories_attributed_to_students
FROM application_status_history AS h
JOIN users AS u ON u.id = h.changed_by
WHERE LOWER(u.role) = 'student';
```

For each new table, after migration rehearsal, compare `SHOW CREATE TABLE <table>` to the new-table definitions above, and check FK actions and indexes again. `SHOW CREATE TABLE` may be run read-only before and after in a clone.

## Safe execution instructions

1. **Do not run this migration against production/shared MySQL yet.** First run the read-only queries using a read-only account and capture results.
2. Get TPO/database owner agreement on any shared-table or status-history changes. Confirm target MySQL version, engines, signedness, charset/collation, schema name, available disk, lock tolerance and migration window.
3. Create and verify a restorable backup. Restore it into a disposable clone, not over the shared database. Disable app writes/startup seeding against that clone unless explicitly intended.
4. Revise the migration after preflight: handle already-present profile columns/tables, resolve index redundancies, confirm names and exact FK parent types, and decide `changed_by` behavior. Add a migration ledger/checkpoint because MySQL DDL is not a single rollbackable transaction.
5. Apply the revised migration once to the clone with a migration-specific account and capture each statement's result. On any failure, stop; inspect which DDL statements committed and prepare a forward repair or restore the clone. Do not blindly rerun the script.
6. Run the post-migration information-schema and `SHOW CREATE TABLE` checks, MySQL integration tests, data integrity checks, and student/TPO smoke tests. Verify status transitions, application uniqueness, notifications and deletion behavior.
7. Schedule shared deployment only after clone verification and an approved rollback/forward-repair plan. Keep application writes paused or coordinated during DDL as required by measured locks. Take a fresh backup immediately before the change.
8. Do not point tests at the shared database. Configure a distinct disposable test schema and assert the test URL/schema is not production before destructive fixture setup.

**Current outcome:** No migration applied and no live MySQL schema verified. SQLite tests are not evidence that the migration is safe for the shared TPO database.
