def test_login_sets_http_only_cookie_and_me_returns_user(client):
    response = client.post(
        "/auth/login",
        json={"email": "specialist@demo.kz", "password": "test-password"},
    )

    assert response.status_code == 200
    assert response.json()["role"] == "specialist"
    assert "httponly" in response.headers["set-cookie"].lower()

    me_response = client.get("/auth/me")
    assert me_response.status_code == 200
    assert me_response.json()["email"] == "specialist@demo.kz"


def test_invalid_login_does_not_authenticate(client):
    response = client.post(
        "/auth/login",
        json={"email": "specialist@demo.kz", "password": "wrong-password"},
    )

    assert response.status_code == 401
    assert client.get("/auth/me").status_code == 401


def test_logout_clears_session(client):
    client.post(
        "/auth/login",
        json={"email": "specialist@demo.kz", "password": "test-password"},
    )

    assert client.post("/auth/logout").status_code == 204
    assert client.get("/auth/me").status_code == 401
