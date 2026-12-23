# PlaceTrack Student Backend – Final MySQL Compatibility Audit

**Audit method:** Read-only static DDL comparison. No MySQL connection, SQL execution, migration, `create_all()`, or record changes were performed.

**Authoritative export used:** `docs/reference/placetrack_structure.sql..sql` (the file available in the workspace; its actual name has an extra `.sql` suffix compared with the requested `docs/reference/placetrack_structure.sql`). It identifies MySQL 8.0.44, InnoDB tables, `utf8mb4_0900_ai_ci` table collations, and database `placetrack`. It is a structure-only export; no row data was inspected.

## Overall result

**PASS for static shared-schema compatibility and migration-clone rehearsal readiness.** The shared tables present in the export match the relevant checked-in SQLAlchemy model columns, types, nullability, primary keys, unique constraints, ordinary indexes, foreign keys and delete behavior. The six student-owned tables are absent from the export, as expected for tables to be added by migration 001; their migration definitions match `backend/app/models/student_assets.py`.

This is not a production migration approval. The SQL migration was not executed or parsed by a MySQL server. Rehearse it on a disposable clone of this schema export first. The database export has no data, so duplicate/orphan-data preconditions cannot be assessed from it.

## Status summary

| Audit item | Status | Finding |
|---|---|---|
| MySQL export identity and version | **PASS** | Export reports MySQL 8.0.44 and InnoDB/utf8mb4 tables. |
| Shared SQLAlchemy models vs export | **PASS** | Tables and modeled columns match for `users`, `student_profiles`, `companies`, `job_opportunities`, `applications`, `application_status_history`, `notifications`, `campus_drives`, and `audit_logs`. |
| Types, nullability and PKs | **PASS** | Export types and nullability match the mapped SQLAlchemy intent, including signed `INT` IDs, `tinyint(1)` booleans, JSON, strings, dates and datetimes. |
| Defaults used for backend writes | **PASS, with operational note** | Export has no server defaults for most fields. SQLAlchemy models specify Python-side defaults for those fields, which the ORM applies to ORM inserts. Non-ORM writers must supply required values. |
| Shared indexes and unique keys | **PASS, with redundancy noted** | Declared unique/index behavior matches. Several secondary `ix_*_id` indexes duplicate primary-key indexes. |
| Shared FKs and delete actions | **PASS** | Export FKs match model declarations, including `CASCADE`, `RESTRICT`, `SET NULL`, and omitted action (`NO ACTION`/restrictive default). |
| Student registration/profile insert compatibility | **PASS, static** | The inspected registration constructs all model-required values or relies on SQLAlchemy defaults; export has no extra mandatory columns. Runtime not exercised. |
| Application, status history, notifications | **PASS, static** | Required fields and application uniqueness/history/notification FKs match. Runtime not exercised. |
| Six new tables against migration | **PASS, source-to-source** | All six are absent in export and their definitions align with student ORM. Parent key types in export match the migration’s signed `INT` children. |
| Student data duplication | **NEEDS REVIEW (design-level duplication)** | Skills and resume filename are duplicated in current schema/model; detailed academics will overlap canonical profile fields after migration. Export has no student data rows to assess drift. |
| MySQL JSON/DATETIME compatibility | **PASS for static support; runtime NEEDS REVIEW** | MySQL 8.0.44 supports JSON; `DATETIME` has no timezone semantics. UTC conversion behavior still needs clone integration verification. |
| Migration rehearsal on clone | **PASS** | Export supplies compatible parent tables, InnoDB engines, and signed `INT` primary IDs; student-owned tables are absent. Rehearse on a disposable clone and inspect output because DDL was not executed here. |

## Shared tables: model-to-export findings

### `User` — `backend/app/models/user.py` — table `users` — **PASS**

| Column group | Model expectation | Export finding |
|---|---|---|
| PK | `id Integer PK` | `int NOT NULL AUTO_INCREMENT PRIMARY KEY` — match |
| Identity/credentials | `name VARCHAR(120)`, `email VARCHAR(180)`, `password_hash VARCHAR(255)`, `role VARCHAR(30)` | Exact names/types/nullability — match |
| Account fields | `contact_number VARCHAR(40)`, `institution VARCHAR(180)`, `is_active Boolean`, `deletion_requested Boolean` | Exact names; booleans export as `tinyint(1) NOT NULL` — match |
| Preferences/time | `notification_preferences JSON`, `admin_preferences JSON`, `created_at DateTime(timezone=True)` | JSON NOT NULL, DATETIME NOT NULL — match to MySQL mapping |
| Constraints/indexes | unique/indexed email; indexed ID | `UNIQUE KEY ix_users_email(email)`, `KEY ix_users_id(id)` — match; `ix_users_id` duplicates the PK index |

There are no server defaults in the export for non-null account fields. ORM `default=` values are client-side. Student registration supplies name, email, hash, role and contact; SQLAlchemy applies Python defaults for institution, active/deletion flags, preference JSON and timestamp. No additional mandatory export column blocks that insert.

### `StudentProfile` — `backend/app/models/student_profile.py` — table `student_profiles` — **PASS for existing columns; migration required for profile additions**

The export contains every base model column: `id`, `user_id`, `student_code`, `course`, `academic_year`, `current_semester`, `tenth_school`, `tenth_pct`, `twelfth_college`, `twelfth_pct`, `grad_college`, `grad_pct`, `backlogs`, `skills`, `resume_filename`, `is_eligible`, `placement_status`, `placed_company`, `placed_month`, `created_at`. Types and nullability match: signed `INT`, `VARCHAR` lengths from the model, `FLOAT`, JSON, `tinyint(1)`, and DATETIME.

Export constraints/indexes: PK `id`; unique `user_id`; unique `student_code`; indexes on ID, course, and student code. These match ORM semantics. `ix_student_profiles_id` duplicates the PK index. FK `user_id -> users.id ON DELETE CASCADE` matches.

The six fields `gender`, `city`, `linkedin_url`, `github_url`, `portfolio_url`, and `profile_photo_storage` are **absent** in the export and are added by migration 001 with the same definitions as the ORM. The profile router reads/writes these attributes, so those APIs require migration 001 first.

### `Company` — `backend/app/models/company.py` — table `companies` — **PASS**

`id INT` PK, `name VARCHAR(160) NOT NULL`, `industry VARCHAR(120) NOT NULL`, `website VARCHAR(255) NOT NULL`, and `created_at DATETIME NOT NULL` all match. `name` has a unique index (`ix_companies_name`); ID has an extra redundant secondary index (`ix_companies_id`) matching ORM metadata. No FKs.

### `JobOpportunity` — `backend/app/models/job.py` — table `job_opportunities` — **PASS**

All mapped columns exist with matching types/nullability: `id INT`, `company_id INT`, `company_name VARCHAR(160)`, `title VARCHAR(180)`, `description TEXT`, `job_type VARCHAR(40)`, `location VARCHAR(140)`, `salary_package VARCHAR(100)`, `deadline DATE`, nullable `external_link VARCHAR(500)`, `instructions TEXT`, `status VARCHAR(20)`, nullable three `FLOAT` eligibility thresholds, JSON `eligible_courses` and `required_skills`, `additional_requirements TEXT`, `is_verified tinyint(1)`, nullable `created_by INT`, and `created_at`/`updated_at DATETIME`.

Indexes in export match model declarations plus MySQL FK indexes: status, title, company name, ID, company ID, creator ID. `ix_job_opportunities_id` duplicates its PK index. FK company uses `ON DELETE RESTRICT`; creator has no explicit action. Both match model declarations.

### `Application` — `backend/app/models/application.py` — table `applications` — **PASS**

All fields match: `id INT`, `application_code VARCHAR(30)`, `student_id INT`, `job_id INT`, `status VARCHAR(30)`, and non-null `applied_at`/`updated_at DATETIME`. Export has unique `(student_id, job_id)` as `uq_student_job_application` and unique application code (`ix_applications_application_code`); this supports duplicate prevention. `job_id` has its FK index. ID and status indexes match ORM metadata; ID secondary index duplicates PK.

FKs match: student profile `ON DELETE CASCADE`; opportunity `ON DELETE RESTRICT`. Student account deletion in the current backend is soft deactivation, preserving rows.

### `ApplicationStatusHistory` — `backend/app/models/application.py` — table `application_status_history` — **PASS**

`id INT`, `application_id INT`, `status VARCHAR(30)`, `remarks TEXT`, nullable `changed_by INT`, `created_at DATETIME` match. FK `application_id -> applications.id ON DELETE CASCADE` matches. FK `changed_by -> users.id` has no explicit action in ORM and no `ON DELETE` in export; this is the restrictive/default action. Export has supporting indexes for both FKs and an ID secondary index; the latter duplicates PK. Student account deactivation avoids deleting history attribution.

### `Notification` — `backend/app/models/notification.py` — table `notifications` — **PASS**

Columns match: `id INT`, `user_id INT`, `title VARCHAR(200)`, `message TEXT`, `category VARCHAR(60)`, nullable `action_label VARCHAR(60)` and `action_target VARCHAR(200)`, `is_read tinyint(1)`, `created_at DATETIME`. Indexes on user, category, and read state match ORM declarations; ID secondary index duplicates PK. FK user `ON DELETE CASCADE` matches.

Student application submission supplies title/message/category/action values; `is_read=False` and timestamp are Python defaults. These satisfy export non-null fields for ORM writes.

### Other loaded TPO models — **PASS**

- `CampusDrive` — `backend/app/models/drive.py` — `campus_drives`: all columns, unique `(company_id,title,drive_date)`, indexes and FKs match. Company FK uses `SET NULL`; creator FK has no explicit delete action. ID secondary index duplicates PK.
- `AuditLog` — `backend/app/models/audit_log.py` — `audit_logs`: all columns/indexes match. Actor FK uses `ON DELETE SET NULL`. ID secondary index duplicates PK.

## Registration, application and notification write review

- **Registration/profile creation — PASS (static):** `backend/app/routers/student.py::register` writes `users`, `student_profiles`, and `student_academic_details` in one session/commit. Required columns in `users` and `student_profiles` are supplied or have SQLAlchemy client defaults. The export shows no extra mandatory fields. MySQL runtime was not exercised.
- **Profile update — PASS (static after migration):** Profile route writes existing user/profile columns and six added profile columns. The six columns are absent from export but present in migration 001. Registration itself does not require those six columns to create its initial row because their migration definitions have empty-string defaults; profile route model access requires them after deployment.
- **Application creation — PASS (static):** Shared columns and unique `(student_id,job_id)` exist. Application, initial status history, and notification are committed together in the student route. Application code uniqueness is also present.
- **History preservation — PASS:** Export’s `changed_by` relationship is restrictive/default, matching ORM. Soft account deactivation avoids attempting user deletion, so it does not break a student-attributed history FK.
- **Notification create/read — PASS (static):** All requested columns, nullable action fields, indexes, user FK and cascade match. Runtime remains untested.

## Six new student tables and migration 001 — **PASS (source-to-source and parent-key check)**

Export parent keys `student_profiles.id` and `job_opportunities.id` are both signed `int` primary keys on InnoDB, satisfying migration 001’s preflight. Migration child IDs are signed `INT`, matching those keys and `Integer` ORM declarations. Export contains none of these six new tables, so there is no existing same-name student-table conflict shown in this structure export.

| Table/model | Migration definition | ORM comparison |
|---|---|---|
| `student_skills` / `StudentSkill` | `id` auto-increment INT PK; student INT; skill 100; category 40 default Other; cascade profile FK; unique student/category/name | Match. Composite unique key begins with student ID; separate student index correctly omitted. |
| `student_academic_details` / `StudentAcademicDetails` | INT PK; student INT; JSON details; cascade profile FK; unique owner | Match. No redundant secondary student index. |
| `student_certifications` / `Certification` | INT PK; student INT; name 180; issuer 180 default empty; nullable DATEs; URL 500; cascade FK; student index | Match. |
| `student_projects` / `StudentProject` | INT PK; student INT; name 180; description TEXT NOT NULL; technologies 500 default empty; URL 500 default empty; cascade FK; student index | Match. Empty description is ORM-side default only, not SQL default. |
| `student_saved_opportunities` / `SavedOpportunity` | INT PK; student/opportunity INT; both cascade FKs; unique pair; opportunity index | Match. Composite unique begins with student ID; no separate student index. |
| `student_resumes` / `Resume` | INT PK; student INT; file name 200; unique storage name 255; DATETIME upload; cascade profile FK; unique student owner | Match. Upload time is ORM-side default only. |

The migration adds six `student_profiles` columns with matching model definitions: gender 30, city 120, LinkedIn/GitHub/portfolio URLs 300 each, profile photo key 255; all are non-null empty-string defaults. These are additive to the shared table; migration does not replace or redefine the TPO table.

**Collation note:** Export tables use `utf8mb4_0900_ai_ci`; migration-created tables specify `DEFAULT CHARSET=utf8mb4` without an explicit collation. They will inherit the database default collation. The dump does not state the database default collation independently. This is **NEEDS REVIEW** for exact collation consistency; on the clone, verify `@@collation_database` and resulting table collations before accepting migration output. It does not affect integer FK type compatibility.

## Duplicate student representations

1. **Skills — confirmed duplication in current schema/model:** `student_profiles.skills` JSON is present in export and `student_skills` is the normalized representation to be added. Student routes currently read/write both for compatibility. The export contains no data rows, so drift cannot be measured.
2. **Academic details — planned duplication:** Existing `student_profiles` holds canonical course/year, institution, percentage/CGPA and backlog columns. Migration adds `student_academic_details.details` JSON containing detailed form values, some of which also feed those canonical columns. Synchronization is application-managed. No `student_academic_details` table/data exists in the export.
3. **Resume name — confirmed legacy/planned duplication:** Export has `student_profiles.resume_filename`; migration adds `student_resumes.file_name` plus `storage_name` and upload time. Routes synchronize the filename. Actual file existence is outside MySQL and cannot be verified from a structure dump.

## MySQL-specific concerns

- **JSON — PASS for server support:** Export identifies MySQL 8.0.44, which supports native JSON. ORM `JSON` maps align with export JSON columns. No runtime serialization test was run.
- **DATETIME — NEEDS REVIEW for timezone round trip:** Export stores model timestamps as `datetime` with no timezone marker. SQLAlchemy `DateTime(timezone=True)` does not give MySQL `DATETIME` timezone storage. Code uses UTC timestamps; clone runtime tests should verify PyMySQL returns/serializes consistently.
- **Indexes — PASS with redundancy:** Export matches model-declared indexes. Extra secondary indexes on `id` duplicate primary-key indexes for `users`, `student_profiles`, `applications`, `application_status_history`, `audit_logs`, `campus_drives`, `companies`, `job_opportunities`, and `notifications`. Recommend dropping `index=True` from PK declarations in a future coordinated model/schema cleanup; do not change shared tables as part of Student migration.
- **FKs — PASS:** Export parent/child types are signed INT and tables are InnoDB. Existing shared FK actions match ORM. Migration new FKs have matching parent types and intended cascades.
- **Unique index names/semantics — PASS:** Export unique keys align with ORM semantics, including email, student code, user/profile, company name, application code and student/job pair. MySQL’s `utf8mb4_0900_ai_ci` collation is case-insensitive for string comparisons/unique values; application-level case normalization should remain consistent.
- **No server defaults — NEEDS OPERATIONAL AWARENESS:** Export’s shared non-null columns generally have no SQL defaults. ORM-side Python defaults cover the backend’s ORM inserts; raw SQL and other services must provide all mandatory values. New migration tables similarly have Python-only defaults for project description and resume timestamp.

## Recommended actions (not implemented)

1. Clone the schema export to a disposable MySQL 8.0.44 database and rehearse migration 001 there. The export is structure-only; use representative synthetic data only in the clone if testing duplicate and FK behavior.
2. Check resulting new-table collation against the shared `utf8mb4_0900_ai_ci` collation; specify an explicit collation in a future migration revision if the clone shows drift.
3. Run clone integration tests for registration, profile updates, application/history/notification creation, JSON round trips, uniqueness races, FK cascades, and DATETIME UTC behavior.
4. Consider removing redundant PK secondary indexes in a separately reviewed TPO/shared schema change; they are not a blocker for migration 001 and must not be dropped by this student migration.
5. Decide a long-term source of truth for duplicated skills, academic fields, and resume filename. No data reconciliation is possible from the structure-only export.

## Final readiness decision

**PASS — ready for migration rehearsal on a disposable clone of the supplied structure export.** Static parent table/type/engine requirements are satisfied, shared schema matches the ORM, and the six student tables are absent as expected. This is not approval to execute against the shared or production database. Migration syntax, resulting collations, row-level constraints and runtime behavior still need clone verification. No SQL or migration was executed for this audit.
