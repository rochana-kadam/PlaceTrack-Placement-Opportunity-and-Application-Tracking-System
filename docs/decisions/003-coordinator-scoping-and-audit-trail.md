# ADR-003: Assignment-Scoped Coordinator Access & Audit Logging

## Status
Accepted

## Context
Placement Coordinators assist TPO staff with screening applications, scheduling interviews, and resolving support queries, but should only access opportunities explicitly assigned to them.

## Decision
1. Coordinator queries derive scope from `coordinator_opportunity_assignments` (`assigned_opportunity_ids(db, coordinator_id)`) before loading applications, interview rosters, analytics, or CSV exports.
2. Coordinators cannot mutate unassigned applications (`HTTP 404`), and their `GET /coordinator/analytics`, `/applications/export`, and `/interviews/export` reuse the exact same scoped filters.
3. TPO deadline scans (`POST /tpo/notifications/scan-deadlines`) deduplicate alert creation by target path to prevent repeat notifications.

## Consequences
- Multiple coordinators operate side-by-side without cross-drive data leakage.
- TPO retains full oversight via centralized `AuditLog` and escalation notifications.
