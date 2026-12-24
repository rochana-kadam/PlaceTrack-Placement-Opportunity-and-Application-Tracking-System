# ADR-005: Defensive Pagination Clamping & Test Isolation

## Status
Accepted

## Context
Administrative tables across Students, Opportunities, Applications, Notifications, and Audit Logs allow URL-driven page numbers and user-selected row limits. Out-of-bounds page numbers or shared test database state could trigger empty views or flaky tests.

## Decision
1. Backend list services clamp `page = min(max(1, page), total_pages)` where `total_pages = max(1, ceil(total / page_size))`.
2. All automated test suites under `backend/tests/` isolate each test case in a fresh in-memory SQLite schema seeded via `seed_initial_data`, ensuring zero mutation of developer MySQL instances.

## Consequences
- UI pagination never lands on empty pages after deletions or filter changes.
- Automated suites execute deterministically without external database dependencies.
