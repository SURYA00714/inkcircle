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
                "name": "Poet",
                "email": "poet@example.com",
                "password": "Password123!",
            },
        )
        token = reg.get_json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}
        yield client, headers
        db.session.remove()
        db.drop_all()


def test_ai_analysis_strategies_and_suggestion_decisions(auth_client):
    client, headers = auth_client

    # Create a story with filler adverb so heuristic generates a suggestion
    res = client.post(
        "/api/writings",
        headers=headers,
        json={
            "title": "The Glass Lantern",
            "genre": "Fantasy",
            "writing_type": "story",
            "content": "<p>She very quietly opened the heavy wooden door and stepped inside.</p>",
        },
    )
    wid = res.get_json()["writing"]["id"]

    # Analyze story
    ai_res = client.post(
        f"/api/ai/analyze/{wid}",
        headers=headers,
        json={"feedback_type": "style", "feedback_tone": "encouraging"},
    )
    assert ai_res.status_code == 201
    fb = ai_res.get_json()["feedback"]
    assert fb["version_number"] == 1
    assert fb["analysis_payload"]["strategy"] == "story"
    assert fb["analysis_payload"]["plot_analysis"] is not None
    assert len(fb["suggestions"]) >= 1

    # Accept suggestion without overwriting original writing
    sid = fb["suggestions"][0]["id"]
    dec_res = client.patch(
        f"/api/ai/feedback/{fb['id']}/suggestions/{sid}",
        headers=headers,
        json={"status": "accepted"},
    )
    assert dec_res.status_code == 200
    assert dec_res.get_json()["feedback"]["suggestions"][0]["status"] == "accepted"

    # Original writing remains untouched
    w_res = client.get(f"/api/writings/{wid}", headers=headers)
    assert "very quietly" in w_res.get_json()["writing"]["plain_text"]

    # Poem strategy check
    poem_res = client.post(
        "/api/writings",
        headers=headers,
        json={
            "title": "Moonlight",
            "genre": "Lyric",
            "writing_type": "poem",
            "content": "<p>Silver threads upon the tide.</p>",
        },
    )
    pid = poem_res.get_json()["writing"]["id"]
    poem_ai = client.post(
        f"/api/ai/analyze/{pid}",
        headers=headers,
        json={"feedback_type": "comprehensive", "feedback_tone": "editorial"},
    )
    assert poem_ai.status_code == 201
    assert poem_ai.get_json()["feedback"]["analysis_payload"]["strategy"] == "poem"

    # History endpoint
    hist_res = client.get(f"/api/ai/history/{wid}", headers=headers)
    assert hist_res.status_code == 200
    assert len(hist_res.get_json()["reports"]) == 1

    # AI status endpoint
    status_res = client.get("/api/ai/status")
    assert status_res.status_code == 200
    assert "status" in status_res.get_json()
    assert "model" in status_res.get_json()
