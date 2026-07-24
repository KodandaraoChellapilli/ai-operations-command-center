from app.core.config import settings


def _auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _register_and_login(client) -> str:
    client.post(
        "/api/v1/auth/register",
        json={
            "name": "Assistant User",
            "email": "assistant-user@example.com",
            "password": "SecurePass123",
            "organization_name": "Assistant Org",
        },
    )
    login_response = client.post(
        "/api/v1/auth/login",
        json={"email": "assistant-user@example.com", "password": "SecurePass123"},
    )
    assert login_response.status_code == 200
    return login_response.json()["access_token"]


def test_stream_chat_and_persist_history(client, tmp_path):
    settings.documents_storage_path = str(tmp_path / "documents")
    token = _register_and_login(client)

    upload_response = client.post(
        "/api/v1/documents/upload",
        headers=_auth_headers(token),
        files={"file": ("support.txt", b"Support policy: refund in 30 days.", "text/plain")},
    )
    assert upload_response.status_code == 201, upload_response.text

    chat_response = client.post(
        "/api/v1/assistant/chat/stream",
        headers=_auth_headers(token),
        json={"question": "What is our refund window?"},
    )
    assert chat_response.status_code == 200
    assert "event: token" in chat_response.text
    assert "refund" in chat_response.text.lower()
    assert "days" in chat_response.text.lower()
    assert "event: done" in chat_response.text

    history_response = client.get("/api/v1/assistant/history", headers=_auth_headers(token))
    assert history_response.status_code == 200
    history = history_response.json()
    assert len(history) == 1
    assert "refund window" in history[0]["question"].lower()
    assert len(history[0]["answer"]) > 0
