from app.core.config import settings


def _auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _register_and_login(client) -> str:
    client.post(
        "/api/v1/auth/register",
        json={
            "name": "Retriever",
            "email": "retriever@example.com",
            "password": "SecurePass123",
            "organization_name": "Search Org",
        },
    )
    login_response = client.post(
        "/api/v1/auth/login",
        json={"email": "retriever@example.com", "password": "SecurePass123"},
    )
    return login_response.json()["access_token"]


def test_similarity_search_returns_relevant_chunks(client, tmp_path):
    settings.documents_storage_path = str(tmp_path / "documents")
    token = _register_and_login(client)

    upload_policy = client.post(
        "/api/v1/documents/upload",
        headers=_auth_headers(token),
        files={"file": ("refund-policy.txt", b"Refund policy allows returns within 30 days.", "text/plain")},
    )
    assert upload_policy.status_code == 201, upload_policy.text

    upload_hr = client.post(
        "/api/v1/documents/upload",
        headers=_auth_headers(token),
        files={"file": ("hr-handbook.txt", b"Vacation policy offers 15 paid days annually.", "text/plain")},
    )
    assert upload_hr.status_code == 201, upload_hr.text

    retrieval_response = client.post(
        "/api/v1/retrieval/search",
        headers=_auth_headers(token),
        json={"query": "What does the refund policy say?", "top_k": 2},
    )
    assert retrieval_response.status_code == 200, retrieval_response.text
    payload = retrieval_response.json()
    assert len(payload["results"]) > 0
    assert payload["results"][0]["document_filename"] == "refund-policy.txt"
