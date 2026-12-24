# TPO & Coordinator Test Coverage Matrix

| Area | Automated Test Suite | Verified Behaviors |
|---|---|---|
| Core TPO CRUD & Reports | `backend/tests/test_tpo_endpoints.py` | Dashboard KPIs, reports, safe delete conflict guards, coordinator assignment |
| Student CSV Import & Eligibility | `backend/tests/test_tpo_bulk_import.py` | UTF-8 BOM/header validation, percentage/backlog bounds, batch import, template download, student export, eligibility sync |
| TPO Enhancements | `backend/tests/test_tpo_enhancements.py` | Bulk status transitions, expired opportunity auto-close, analytics breakdown, audit CSV export, deadline alerts |
| Opportunities & Drives Filters | `backend/tests/test_tpo_filters_and_drives.py` | Work-mode filter, company search/industry filter, upcoming drives toggle, drives CSV export |
| Notifications & RBAC | `backend/tests/test_tpo_notifications_and_rbac.py` | Read/unread tabs, bulk mark-read, cross-user isolation, role guards |
| TPO Service Units & Security | `backend/tests/test_tpo_service_units.py`, `backend/tests/test_tpo_settings_security.py` | Eligibility calculation rules, company name cascade sync, password change validation, deletion audit logs |
| Coordinator Module & Analytics | `backend/tests/test_coordinator_module.py`, `backend/tests/test_coordinator_analytics.py`, `backend/tests/test_coordinator_backend_edge_cases.py` | Interview scheduling/reschedule/results, support escalation, assignment-scoped analytics & CSV exports |
