"""Authentication API tests."""

from __future__ import annotations

from fastapi.testclient import TestClient


def test_registration_succeeds(client: TestClient):
    resp = client.post(
        "/auth/register",
        json={"fullName": "Test User", "email": "test@example.com", "password": "password123"},
    )
    assert resp.status_code == 201
    data = resp.json()
    assert data["access_token"]
    assert data["token_type"] == "bearer"
    assert data["user"]["email"] == "test@example.com"
    assert data["user"]["name"] == "Test User"


def test_duplicate_registration_fails(client: TestClient):
    payload = {"fullName": "Test User", "email": "dupe@example.com", "password": "password123"}
    assert client.post("/auth/register", json=payload).status_code == 201
    resp = client.post("/auth/register", json=payload)
    assert resp.status_code == 409
    assert resp.json()["detail"]["code"] == "EMAIL_EXISTS"


def test_valid_login_returns_access_token(client: TestClient):
    client.post(
        "/auth/register",
        json={"fullName": "Login User", "email": "login@example.com", "password": "password123"},
    )
    resp = client.post(
        "/auth/login",
        json={"email": "login@example.com", "password": "password123"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["access_token"]
    assert data["token_type"] == "bearer"
    assert data["user"]["email"] == "login@example.com"


def test_incorrect_password_returns_401(client: TestClient):
    client.post(
        "/auth/register",
        json={"fullName": "Login User", "email": "badpass@example.com", "password": "password123"},
    )
    resp = client.post(
        "/auth/login",
        json={"email": "badpass@example.com", "password": "wrong-password"},
    )
    assert resp.status_code == 401
    assert resp.json()["detail"]["code"] == "INVALID_CREDENTIALS"


def test_login_works_without_authorization_header(client: TestClient):
    client.post(
        "/auth/register",
        json={"fullName": "No Auth Header", "email": "nohdr@example.com", "password": "password123"},
    )
    resp = client.post(
        "/auth/login",
        json={"email": "nohdr@example.com", "password": "password123"},
        headers={},
    )
    assert resp.status_code == 200
    assert resp.json()["access_token"]


def test_protected_endpoints_require_valid_token(client: TestClient):
    unauth = client.get("/auth/me")
    assert unauth.status_code == 401

    bad = client.get("/auth/me", headers={"Authorization": "Bearer not-a-real-token"})
    assert bad.status_code == 401

    reg = client.post(
        "/auth/register",
        json={"fullName": "Protected", "email": "prot@example.com", "password": "password123"},
    )
    token = reg.json()["access_token"]
    ok = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert ok.status_code == 200
    assert ok.json()["email"] == "prot@example.com"

    reports = client.get("/reports")
    assert reports.status_code == 401
