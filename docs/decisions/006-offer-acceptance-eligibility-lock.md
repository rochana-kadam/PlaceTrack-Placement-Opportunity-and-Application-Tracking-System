# ADR-006: Offer Acceptance Eligibility Lock Policy

## Status
Accepted

## Context
Institutional placement policy permits students who receive an initial offer (`Selected` / `Offer`) to continue applying for additional opportunities unless and until they formally accept an offer.

## Decision
1. Add explicit terminal-control statuses `Offer Accepted` and `Offer Declined` across TPO and Coordinator application schemas and transition workflows.
2. `Selected` updates `student_profiles.placement_status = "Placed"` while preserving `is_eligible = True`.
3. `Offer Accepted` sets `placement_status = "Placed"` and automatically sets `is_eligible = False`, blocking further applications in `POST /api/v1/student/applications` without requiring extra student-side lock tables.
4. `Offer Declined` recalculates placement state from remaining `Selected`/`Offer Accepted` applications and restores `is_eligible = True` when `backlogs == 0`.
5. `POST /api/v1/tpo/students/recalculate-eligibility` respects `Offer Accepted` locks so batch sync never clears an accepted-offer block.

## Consequences
- No database schema changes are required.
- Coordinators and TPO control official offer confirmation in line with college placement cell rules.
