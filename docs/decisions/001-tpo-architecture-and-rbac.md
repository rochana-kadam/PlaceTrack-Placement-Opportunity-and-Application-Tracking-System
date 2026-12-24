# ADR-001: Shared Database Schema & Role-Based Access Boundaries

## Status
Accepted

## Context
PlaceTrack serves three distinct personas—Training & Placement Officers (TPO), Placement Coordinators, and Students—over a unified MySQL 8+ schema (`placetrack`). Independent parallel development across team branches requires zero destructive column rewrites and clear endpoint role enforcement.

## Decision
1. All three modules share canonical core tables (`users`, `student_profiles`, `companies`, `job_opportunities`, `campus_drives`, `applications`, `application_status_history`, `notifications`, `audit_logs`) using signed `INT` primary/foreign keys and InnoDB `utf8mb4_unicode_ci`.
2. FastAPI dependency guards (`require_tpo`, `require_coordinator`, `require_student`) enforce JWT bearer role checks before invoking service functions.
3. Additive changes ship exclusively as idempotent SQL migrations (`000_baseline.sql` through `003_add_work_mode.sql`).

## Consequences
- Branches merge cleanly with zero schema divergence.
- Administrative writes in TPO and Coordinator workspaces always record immutable `AuditLog` entries.
