import pytest

from app import create_app
from app.extensions import db


@pytest.fixture()
def auth_client():
    app = create_app("testing")
    with app.app_context():
        db.create_all()
        client = app.test_client()
        reg = client.post(
            "/api/auth/register",
            json={
                "name": "Analyst",
                "email": "analyst@example.com",
                "password": "Password123!",
            },
        )
        headers = {"Authorization": f"Bearer {reg.get_json()['access_token']}"}
        yield client, headers
        db.session.remove()
        db.drop_all()


def test_progress_and_goals(auth_client):
    client, headers = auth_client

    w = client.post(
        "/api/writings",
        headers=headers,
        json={
            "title": "Essay on Craft",
            "genre": "Non-Fiction",
            "writing_type": "essay",
            "content": "<p>Good prose requires clarity, rhythm, and deliberate revision.</p>",
        },
    )
    wid = w.get_json()["writing"]["id"]
    client.post(f"/api/ai/analyze/{wid}", headers=headers, json={})

    goal = client.post(
        "/api/analytics/goals",
        headers=headers,
        json={"title": "Weekly 500 words", "target_words": 500, "target_writings": 2, "period": "weekly"},
    )
    assert goal.status_code == 201

    prog = client.get("/api/analytics/progress", headers=headers)
    assert prog.status_code == 200
    data = prog.get_json()
    assert data["summary"]["total_writings"] == 1
    assert data["summary"]["total_ai_reports"] == 1
    assert len(data["score_trends"]) == 1

    goals_res = client.get("/api/analytics/goals", headers=headers)
    assert goals_res.status_code == 200
    assert goals_res.get_json()["goals"][0]["current_writings"] == 1
