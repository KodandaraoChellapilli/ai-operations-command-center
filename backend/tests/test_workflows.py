def _login(client, email: str, password: str) -> str:
    response = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert response.status_code == 200, response.text
    return response.json()["access_token"]


def _headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_workflow_ticket_lifecycle_with_approval_and_audit(client):
    client.post(
        "/api/v1/auth/register",
        json={
            "name": "Admin User",
            "email": "workflow-admin@example.com",
            "password": "SecurePass123",
            "organization_name": "Workflow Org",
        },
    )

    admin_token = _login(client, "workflow-admin@example.com", "SecurePass123")
    create_manager = client.post(
        "/api/v1/auth/users",
        headers=_headers(admin_token),
        json={
            "name": "Manager User",
            "email": "workflow-manager@example.com",
            "password": "SecurePass123",
            "role": "Manager",
        },
    )
    assert create_manager.status_code == 201, create_manager.text
    manager_token = _login(client, "workflow-manager@example.com", "SecurePass123")

    create_ticket_response = client.post(
        "/api/v1/workflows/tickets",
        headers=_headers(admin_token),
        json={
            "title": "Billing outage",
            "description": "Enterprise billing endpoint is failing.",
            "priority": "high",
        },
    )
    assert create_ticket_response.status_code == 201, create_ticket_response.text
    ticket_id = create_ticket_response.json()["id"]

    trigger_response = client.post(
        "/api/v1/workflows/runs",
        headers=_headers(admin_token),
        json={"workflow_name": "approval_gate", "ticket_id": ticket_id},
    )
    assert trigger_response.status_code == 201, trigger_response.text
    assert trigger_response.json()["status"] == "waiting_approval"

    approvals_response = client.get("/api/v1/workflows/approvals/pending", headers=_headers(manager_token))
    assert approvals_response.status_code == 200
    approvals = approvals_response.json()
    assert len(approvals) == 1
    approval_id = approvals[0]["id"]

    decision_response = client.post(
        f"/api/v1/workflows/approvals/{approval_id}/decision",
        headers=_headers(manager_token),
        json={"approved": True, "comment": "Approved for immediate remediation"},
    )
    assert decision_response.status_code == 200, decision_response.text
    assert decision_response.json()["status"] == "approved"

    tickets_response = client.get("/api/v1/workflows/tickets", headers=_headers(admin_token))
    assert tickets_response.status_code == 200
    assert tickets_response.json()[0]["status"] == "approved"

    notifications_response = client.get("/api/v1/workflows/notifications", headers=_headers(admin_token))
    assert notifications_response.status_code == 200
    assert len(notifications_response.json()) > 0

    audit_logs_response = client.get("/api/v1/workflows/audit-logs", headers=_headers(admin_token))
    assert audit_logs_response.status_code == 200
    actions = [item["action"] for item in audit_logs_response.json()]
    assert "ticket_created" in actions
    assert "workflow_triggered" in actions
    assert "approval_decided" in actions


def test_workflow_definitions_and_status_update(client):
    client.post(
        "/api/v1/auth/register",
        json={
            "name": "Employee User",
            "email": "workflow-employee@example.com",
            "password": "SecurePass123",
            "organization_name": "Workflow Org 2",
        },
    )
    employee_token = _login(client, "workflow-employee@example.com", "SecurePass123")

    defs_response = client.get("/api/v1/workflows/definitions", headers=_headers(employee_token))
    assert defs_response.status_code == 200
    names = {item["name"] for item in defs_response.json()}
    assert "ticket_triage" in names
    assert "approval_gate" in names
    assert "ticket_resolution" in names

    create_ticket_response = client.post(
        "/api/v1/workflows/tickets",
        headers=_headers(employee_token),
        json={
            "title": "Password reset request",
            "description": "Need reset for onboarding account.",
            "priority": "low",
        },
    )
    ticket_id = create_ticket_response.json()["id"]

    status_update_response = client.patch(
        f"/api/v1/workflows/tickets/{ticket_id}/status",
        headers=_headers(employee_token),
        json={"status": "in_progress"},
    )
    assert status_update_response.status_code == 200
    assert status_update_response.json()["status"] == "in_progress"
