# ADR-002: Bulk Student CSV Import & Eligibility Sync Rules

## Status
Accepted

## Context
Onboarding batches of graduating students manually one form at a time slows placement preparation and increases data-entry mistakes around percentage bounds and backlog eligibility.

## Decision
1. `POST /api/v1/tpo/students/import-csv` accepts structured UTF-8 CSV data and validates every row individually before inserting `User` and `StudentProfile` pairs.
2. Any duplicate `email`, duplicate `student_code`, missing required column, or out-of-range percentage (`0..100`) is reported with exact row number without crashing valid rows.
3. Active backlogs automatically clamp `is_eligible = False` during both CSV import and batch `POST /api/v1/tpo/students/recalculate-eligibility`.

## Consequences
- Partial batch imports produce transparent per-row diagnostics (`created_codes`, `errors`) and write one summary entry to `audit_logs`.
- Batch onboarding downloads via `GET /api/v1/tpo/students/import-template` ensure exact column alignment.
