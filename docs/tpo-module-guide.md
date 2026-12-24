# PlaceTrack TPO & Coordinator Module Guide

## Overview
This guide covers the workflows and engineering guarantees for the Training & Placement Officer (TPO) portal (`frontend/pages/tpo-*.html`, `backend/app/routers/tpo/`) and the Placement Coordinator backend (`backend/app/routers/coordinator.py`).

## TPO Core Workflows
- **Dashboard (`tpo-dashboard.html`)**: Real-time student, active opportunity, application pipeline, and placement KPIs with click-through stage filtering and manual refresh.
- **Opportunities (`tpo-opportunities.html`)**: Create, verify, publish, assign coordinators, export CSV (`GET /api/v1/tpo/opportunities/export`), and batch-close overdue listings (`POST /api/v1/tpo/opportunities/close-expired`).
- **Applications (`tpo-applications.html`)**: Single-record and multi-select batch transitions (`PATCH /api/v1/tpo/applications/bulk-status`) plus filtered CSV export (`GET /api/v1/tpo/applications/export`).
- **Students (`tpo-students.html`)**: Individual CRUD, batch CSV template download, bulk student CSV onboarding (`POST /api/v1/tpo/students/import-csv`), CSV export, and backlog eligibility synchronization.
- **Reports & Audit Trail (`tpo-reports.html`, `tpo-audit-logs.html`)**: Academic-year conversion analytics (`GET /api/v1/tpo/reports/analytics`), printable summaries, and exportable audit history CSV (`GET /api/v1/tpo/audit-logs/export`).

## Coordinator Backend Scoping
- All Coordinator API routes enforce `require_coordinator` (`role == "coordinator"`).
- Every opportunity, application, interview, analytics breakdown (`GET /api/v1/coordinator/analytics`), and CSV export is strictly constrained by `CoordinatorOpportunityAssignment`.

## Offer Acceptance Lock Policy (Option 2)
- `Selected` / `Offer`: marks student `placement_status = "Placed"` while keeping `is_eligible = True` so students remain eligible for other drives until formally accepting.
- `Offer Accepted`: keeps `Placed` and sets `is_eligible = False`, blocking further applications cleanly.
- `Offer Declined`: clears `Placed` (unless another `Selected` offer exists) and restores `is_eligible = True` when `backlogs == 0`.
