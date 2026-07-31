def _login(client, email: str, password: str) -> str:
    response = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert response.status_code == 200, response.text
    return response.json()["access_token"]


def _headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_product_feature_endpoints(client):
    register_response = client.post(
        "/api/v1/auth/register",
        json={
            "name": "Product Admin",
            "email": "product-admin@example.com",
            "password": "SecurePass123",
            "organization_name": "Product Feature Org",
        },
    )
    assert register_response.status_code == 201, register_response.text
    admin_token = _login(client, "product-admin@example.com", "SecurePass123")

    create_user_response = client.post(
        "/api/v1/auth/users",
        headers=_headers(admin_token),
        json={
            "name": "Org Manager",
            "email": "org-manager@example.com",
            "password": "SecurePass123",
            "role": "Manager",
        },
    )
    assert create_user_response.status_code == 201, create_user_response.text
    manager_id = create_user_response.json()["id"]

    users_response = client.get("/api/v1/auth/users", headers=_headers(admin_token))
    assert users_response.status_code == 200
    assert len(users_response.json()) >= 2

    update_user_response = client.patch(
        f"/api/v1/auth/users/{manager_id}",
        headers=_headers(admin_token),
        json={"role": "Employee"},
    )
    assert update_user_response.status_code == 200
    assert update_user_response.json()["role"] == "Employee"

    settings_response = client.get("/api/v1/organization/settings", headers=_headers(admin_token))
    assert settings_response.status_code == 200

    update_settings_response = client.put(
        "/api/v1/organization/settings",
        headers=_headers(admin_token),
        json={
            "name": "Product Feature Org Updated",
            "description": "Updated organization profile",
            "logo_url": "https://example.com/logo.svg",
        },
    )
    assert update_settings_response.status_code == 200
    assert update_settings_response.json()["name"] == "Product Feature Org Updated"

    billing_response = client.get("/api/v1/billing/summary", headers=_headers(admin_token))
    assert billing_response.status_code == 200
    assert billing_response.json()["payment_provider_status"] == "Not Configured"

    update_billing_response = client.put(
        "/api/v1/billing/plan",
        headers=_headers(admin_token),
        json={
            "subscription_plan": "professional",
            "subscription_status": "active",
            "monthly_token_quota": 500000,
        },
    )
    assert update_billing_response.status_code == 200
    assert update_billing_response.json()["subscription_plan"] == "professional"

    definitions_response = client.get("/api/v1/workflows/definitions", headers=_headers(admin_token))
    assert definitions_response.status_code == 200

    create_definition_response = client.post(
        "/api/v1/workflows/definitions",
        headers=_headers(admin_token),
        json={
            "name": "custom_onboarding",
            "trigger": "manual",
            "action": "do onboarding steps",
            "status": "active",
        },
    )
    assert create_definition_response.status_code == 201, create_definition_response.text
    custom_workflow = create_definition_response.json()

    update_definition_response = client.patch(
        f"/api/v1/workflows/definitions/{custom_workflow['id']}",
        headers=_headers(admin_token),
        json={"status": "paused"},
    )
    assert update_definition_response.status_code == 200
    assert update_definition_response.json()["status"] == "paused"

    create_ticket_response = client.post(
        "/api/v1/workflows/tickets",
        headers=_headers(admin_token),
        json={
            "title": "Onboarding request",
            "description": "Process onboarding workflow.",
            "priority": "medium",
        },
    )
    assert create_ticket_response.status_code == 201, create_ticket_response.text
    ticket_id = create_ticket_response.json()["id"]

    run_response = client.post(
        "/api/v1/workflows/runs",
        headers=_headers(admin_token),
        json={"workflow_name": "custom_onboarding", "ticket_id": ticket_id},
    )
    assert run_response.status_code == 201, run_response.text

    notifications_response = client.get("/api/v1/workflows/notifications", headers=_headers(admin_token))
    assert notifications_response.status_code == 200
    if notifications_response.json():
        notification_id = notifications_response.json()[0]["id"]
        mark_read_response = client.patch(
            f"/api/v1/workflows/notifications/{notification_id}/read",
            headers=_headers(admin_token),
        )
        assert mark_read_response.status_code == 200
        delete_notification_response = client.delete(
            f"/api/v1/workflows/notifications/{notification_id}",
            headers=_headers(admin_token),
        )
        assert delete_notification_response.status_code == 200

    analytics_response = client.get("/api/v1/analytics/overview", headers=_headers(admin_token))
    assert analytics_response.status_code == 200
    assert "documents_indexed" in analytics_response.json()

    agents_response = client.get("/api/v1/agents", headers=_headers(admin_token))
    assert agents_response.status_code == 200
    assert len(agents_response.json()) >= 4

    execute_agent_response = client.post(
        "/api/v1/agents/execute",
        headers=_headers(admin_token),
        json={"message": "Run support analysis for ticket"},
    )
    assert execute_agent_response.status_code == 200, execute_agent_response.text

    runs_response = client.get("/api/v1/agents/runs", headers=_headers(admin_token))
    assert runs_response.status_code == 200
    assert len(runs_response.json()) >= 1

    delete_definition_response = client.delete(
        f"/api/v1/workflows/definitions/{custom_workflow['id']}",
        headers=_headers(admin_token),
    )
    assert delete_definition_response.status_code == 200

    delete_user_response = client.delete(
        f"/api/v1/auth/users/{manager_id}",
        headers=_headers(admin_token),
    )
    assert delete_user_response.status_code == 200
