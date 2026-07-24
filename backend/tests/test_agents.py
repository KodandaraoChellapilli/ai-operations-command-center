from app.core.config import settings


def _auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _register_and_login(client) -> str:
    client.post(
        "/api/v1/auth/register",
        json={
            "name": "Agent User",
            "email": "agent-user@example.com",
            "password": "SecurePass123",
            "organization_name": "Agent Org",
        },
    )
    login_response = client.post(
        "/api/v1/auth/login",
        json={"email": "agent-user@example.com", "password": "SecurePass123"},
    )
    assert login_response.status_code == 200
    return login_response.json()["access_token"]


def test_knowledge_agent_route(client, tmp_path):
    settings.documents_storage_path = str(tmp_path / "documents")
    token = _register_and_login(client)

    client.post(
        "/api/v1/documents/upload",
        headers=_auth_headers(token),
        files={"file": ("policy.txt", b"Refund policy is 30 days.", "text/plain")},
    )

    response = client.post(
        "/api/v1/agents/orchestrate",
        headers=_auth_headers(token),
        json={"message": "What is our refund policy?"},
    )
    assert response.status_code == 200
    payload = response.json()
    assert payload["selected_agent"] == "knowledge_agent"
    assert len(payload["response"]) > 0


def test_support_agent_route(client):
    token = _register_and_login(client)
    response = client.post(
        "/api/v1/agents/orchestrate",
        headers=_auth_headers(token),
        json={"message": "Customer support issue: urgent ticket for failed billing"},
    )
    assert response.status_code == 200
    payload = response.json()
    assert payload["selected_agent"] == "support_agent"
    assert "Priority" in payload["response"]


def test_workflow_and_analytics_routes(client):
    token = _register_and_login(client)

    workflow_response = client.post(
        "/api/v1/agents/orchestrate",
        headers=_auth_headers(token),
        json={"message": "Create a workflow automation for refund approvals"},
    )
    assert workflow_response.status_code == 200
    assert workflow_response.json()["selected_agent"] == "workflow_agent"

    analytics_response = client.post(
        "/api/v1/agents/orchestrate",
        headers=_auth_headers(token),
        json={"message": "Generate analytics report for document metrics"},
    )
    assert analytics_response.status_code == 200
    assert analytics_response.json()["selected_agent"] == "analytics_agent"
