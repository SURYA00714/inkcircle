import pytest

from app import create_app
from app.extensions import db


@pytest.fixture()
def client():
    app = create_app("testing")
    with app.app_context():
        db.create_all()
        yield app.test_client()
        db.session.remove()
        db.drop_all()


def test_register_login_me_profile_logout(client):
    # Register
    res = client.post(
        "/api/auth/register",
        json={
            "name": "Sachin S",
            "email": "sachin@inkcircle.dev",
            "password": "Password123!",
            "preferred_genres": ["Literary Fiction", "Poetry"],
        },
    )
    assert res.status_code == 201
    data = res.get_json()
    assert data["user"]["email"] == "sachin@inkcircle.dev"
    assert data["user"]["role"] == "writer"
    token = data["access_token"]

    # Duplicate email fails
    dup = client.post(
        "/api/auth/register",
        json={
            "name": "Another",
            "email": "sachin@inkcircle.dev",
            "password": "Password123!",
        },
    )
    assert dup.status_code == 409

    # Wrong password fails
    bad_login = client.post(
        "/api/auth/login",
        json={"email": "sachin@inkcircle.dev", "password": "WrongPassword"},
    )
    assert bad_login.status_code == 401

    # Me endpoint
    me_res = client.get(
        "/api/auth/me", headers={"Authorization": f"Bearer {token}"}
    )
    assert me_res.status_code == 200
    assert me_res.get_json()["user"]["name"] == "Sachin S"

    # Profile update + password change
    upd_res = client.put(
        "/api/auth/profile",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "bio": "Writing short stories and essays.",
            "current_password": "Password123!",
            "new_password": "NewPassword456!",
        },
    )
    assert upd_res.status_code == 200
    assert upd_res.get_json()["user"]["bio"] == "Writing short stories and essays."

    # Login with new password
    new_login = client.post(
        "/api/auth/login",
        json={"email": "sachin@inkcircle.dev", "password": "NewPassword456!"},
    )
    assert new_login.status_code == 200

    # Logout
    out_res = client.post("/api/auth/logout")
    assert out_res.status_code == 200


def test_quick_login_and_seeded_feed(client):
    quick_w = client.post("/api/auth/quick-login", json={"role": "writer"})
    assert quick_w.status_code == 200
    assert quick_w.get_json()["user"]["role"] == "writer"

    quick_a = client.post("/api/auth/quick-login", json={"role": "admin"})
    assert quick_a.status_code == 200
    assert quick_a.get_json()["user"]["role"] == "admin"

    feed = client.get("/api/community/writings")
    assert feed.status_code == 200
    assert feed.get_json()["total"] >= 4
