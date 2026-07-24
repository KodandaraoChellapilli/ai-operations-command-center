from app.core.config import settings


def _auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _login(client, email: str) -> str:
    response = client.post("/api/v1/auth/login", json={"email": email, "password": "SecurePass123"})
    assert response.status_code == 200, response.text
    return response.json()["access_token"]


def _register_and_login(
    client,
    email: str = "docadmin@example.com",
    organization_name: str = "Acme Docs",
) -> str:
    client.post(
        "/api/v1/auth/register",
        json={
            "name": "Doc Admin",
            "email": email,
            "password": "SecurePass123",
            "organization_name": organization_name,
        },
    )
    return _login(client, email)


def test_upload_list_download_and_delete_document(client, tmp_path):
    settings.documents_storage_path = str(tmp_path / "documents")
    token = _register_and_login(client)

    upload_response = client.post(
        "/api/v1/documents/upload",
        headers=_auth_headers(token),
        files={"file": ("policy.txt", b"refund policy content", "text/plain")},
    )
    assert upload_response.status_code == 201, upload_response.text
    uploaded_document = upload_response.json()
    assert uploaded_document["status"] in {"uploaded", "indexed"}

    list_response = client.get("/api/v1/documents", headers=_auth_headers(token))
    assert list_response.status_code == 200
    listed_documents = list_response.json()
    assert len(listed_documents) == 1
    assert listed_documents[0]["filename"] == "policy.txt"

    document_id = uploaded_document["id"]
    download_response = client.get(f"/api/v1/documents/{document_id}/download", headers=_auth_headers(token))
    assert download_response.status_code == 200
    assert download_response.content == b"refund policy content"

    delete_response = client.delete(f"/api/v1/documents/{document_id}", headers=_auth_headers(token))
    assert delete_response.status_code == 200

    deleted_list_response = client.get("/api/v1/documents", headers=_auth_headers(token))
    deleted_documents = deleted_list_response.json()
    assert deleted_documents[0]["status"] == "deleted"


def test_upload_rejects_unsupported_file_type(client, tmp_path):
    settings.documents_storage_path = str(tmp_path / "documents")
    token = _register_and_login(client, email="docs2@example.com")

    upload_response = client.post(
        "/api/v1/documents/upload",
        headers=_auth_headers(token),
        files={"file": ("script.exe", b"binary", "application/octet-stream")},
    )
    assert upload_response.status_code == 400
    assert "Unsupported file type" in upload_response.text


def test_documents_are_organization_scoped(client, tmp_path):
    settings.documents_storage_path = str(tmp_path / "documents")
    token_one = _register_and_login(client, email="orgone@example.com", organization_name="Org One")
    create_member = client.post(
        "/api/v1/auth/users",
        headers=_auth_headers(token_one),
        json={
            "name": "Org One Member",
            "email": "orgtwo@example.com",
            "password": "SecurePass123",
            "role": "Employee",
        },
    )
    assert create_member.status_code == 201
    token_two = _login(client, "orgtwo@example.com")

    upload_response = client.post(
        "/api/v1/documents/upload",
        headers=_auth_headers(token_one),
        files={"file": ("notes.txt", b"org one only", "text/plain")},
    )
    assert upload_response.status_code == 201
    document_id = upload_response.json()["id"]

    other_org_download = client.get(f"/api/v1/documents/{document_id}/download", headers=_auth_headers(token_two))
    assert other_org_download.status_code == 200

    third_token = _register_and_login(
        client,
        email="other-tenant@example.com",
        organization_name="Different Org",
    )

    forbidden_download = client.get(f"/api/v1/documents/{document_id}/download", headers=_auth_headers(third_token))
    assert forbidden_download.status_code == 404
