def test_register_login_and_me(client):
    register_payload = {
        "name": "Alice Admin",
        "email": "alice@example.com",
        "password": "SecurePass123",
        "organization_name": "Acme Inc",
    }

    register_response = client.post("/api/v1/auth/register", json=register_payload)
    assert register_response.status_code == 201, register_response.text
    register_data = register_response.json()
    assert register_data["user"]["organization_name"] == "Acme Inc"
    assert register_data["user"]["role"] == "Admin"
    assert "access_token" in register_data

    login_response = client.post(
        "/api/v1/auth/login",
        json={"email": "alice@example.com", "password": "SecurePass123"},
    )
    assert login_response.status_code == 200
    login_data = login_response.json()
    assert login_data["token_type"] == "bearer"

    token = login_data["access_token"]
    me_response = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_response.status_code == 200
    me_data = me_response.json()
    assert me_data["email"] == "alice@example.com"
    assert me_data["organization_name"] == "Acme Inc"


def test_invalid_login_returns_401(client):
    register_payload = {
        "name": "Eve Employee",
        "email": "eve@example.com",
        "password": "SecurePass123",
        "organization_name": "Acme Inc Invalid Login",
    }
    client.post("/api/v1/auth/register", json=register_payload)

    login_response = client.post(
        "/api/v1/auth/login",
        json={"email": "eve@example.com", "password": "WrongPass123"},
    )
    assert login_response.status_code == 401
    assert "Invalid email or password." in login_response.text


def test_admin_route_rejects_non_admin(client):
    admin_registration = client.post(
        "/api/v1/auth/register",
        json={
            "name": "Org Admin",
            "email": "admin@example.com",
            "password": "SecurePass123",
            "organization_name": "Acme Admin Org",
        },
    )
    admin_token = admin_registration.json()["access_token"]

    create_user_response = client.post(
        "/api/v1/auth/users",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={
            "name": "Mark Manager",
            "email": "mark@example.com",
            "password": "SecurePass123",
            "role": "Manager",
        },
    )
    assert create_user_response.status_code == 201

    login_response = client.post(
        "/api/v1/auth/login",
        json={"email": "mark@example.com", "password": "SecurePass123"},
    )
    assert login_response.status_code == 200, login_response.text
    token = login_response.json()["access_token"]

    admin_route_response = client.get(
        "/api/v1/auth/admin-only",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert admin_route_response.status_code == 403
