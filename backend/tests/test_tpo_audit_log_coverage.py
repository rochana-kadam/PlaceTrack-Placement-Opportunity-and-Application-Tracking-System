from fastapi.testclient import TestClient

from tests.conftest import login_headers


def test_tpo_mutations_emit_filterable_audit_log_entries(client: TestClient) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")

    create_comp = client.post(
        "/api/v1/tpo/companies",
        headers=headers,
        json={
            "name": "AuditVerify Systems",
            "industry": "Cybersecurity",
            "website": "https://auditverify.example.com",
        },
    )
    assert create_comp.status_code == 201

    logs = client.get(
        "/api/v1/tpo/audit-logs",
        params={"entity_type": "company", "search": "AuditVerify"},
        headers=headers,
    )
    assert logs.status_code == 200
    items = logs.json()["items"]
    assert any(item["action"] == "CREATE_COMPANY" and "AuditVerify" in item["details"] for item in items)


def test_tpo_student_creation_records_audit_trail(client: TestClient) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")
    created = client.post(
        "/api/v1/tpo/students",
        headers=headers,
        json={
            "name": "Audit Student",
            "email": "audit.student@example.com",
            "student_code": "STU2026888",
            "course": "MCA",
        },
    )
    assert created.status_code == 201

    logs = client.get(
        "/api/v1/tpo/audit-logs",
        params={"entity_type": "student", "search": "STU2026888"},
        headers=headers,
    )
    assert logs.status_code == 200
    assert len(logs.json()["items"]) >= 1
