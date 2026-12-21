import pytest

from app import create_app
from app.extensions import db
from app.models import User


@pytest.fixture()
def app_ctx():
    app = create_app("testing")
    with app.app_context():
        db.create_all()
        yield app
        db.session.remove()
        db.drop_all()


def test_community_interactions_and_admin_moderation(app_ctx):
    client = app_ctx.test_client()

    # Register author and reader
    r1 = client.post(
        "/api/auth/register",
        json={"name": "Author", "email": "author@example.com", "password": "Password123!"},
    )
    h1 = {"Authorization": f"Bearer {r1.get_json()['access_token']}"}

    r2 = client.post(
        "/api/auth/register",
        json={"name": "Reader", "email": "reader@example.com", "password": "Password123!"},
    )
    h2 = {"Authorization": f"Bearer {r2.get_json()['access_token']}"}

    # Author creates & publishes story
    w = client.post(
        "/api/writings",
        headers=h1,
        json={
            "title": "Harbor Lights",
            "genre": "Drama",
            "writing_type": "story",
            "content": "<p>Lanterns swayed above the pier.</p>",
        },
    )
    wid = w.get_json()["writing"]["id"]
    client.post(f"/api/writings/{wid}/publish", headers=h1)

    # Public feed & search
    feed = client.get("/api/community/writings?genre=Drama&q=Harbor")
    assert feed.status_code == 200
    assert feed.get_json()["total"] == 1

    # Reader comments, replies, rates, likes, bookmarks, reports
    c1 = client.post(
        f"/api/community/writings/{wid}/comments",
        headers=h2,
        json={"body": "Vivid imagery!", "is_constructive_feedback": True},
    )
    assert c1.status_code == 201
    cid = c1.get_json()["comment"]["id"]

    c2 = client.post(
        f"/api/community/writings/{wid}/comments",
        headers=h1,
        json={"body": "Thanks for reading!", "parent_id": cid},
    )
    assert c2.status_code == 201

    rate = client.post(f"/api/community/writings/{wid}/rate", headers=h2, json={"score": 5})
    assert rate.status_code == 200
    assert rate.get_json()["avg_rating"] == 5.0

    like = client.post(f"/api/community/writings/{wid}/like", headers=h2)
    assert like.get_json()["liked"] is True

    bm = client.post(f"/api/community/writings/{wid}/bookmark", headers=h2)
    assert bm.get_json()["bookmarked"] is True

    rep = client.post(
        "/api/community/reports",
        headers=h2,
        json={"writing_id": wid, "reason": "Test moderation queue"},
    )
    assert rep.status_code == 201
    rid = rep.get_json()["report"]["id"]

    # Non-admin blocked from admin endpoints
    assert client.get("/api/admin/overview", headers=h2).status_code == 403

    # Promote reader to admin in DB for admin verification
    admin_user = User.query.filter_by(email="reader@example.com").first()
    admin_user.role = "admin"
    db.session.commit()

    ov = client.get("/api/admin/overview", headers=h2)
    assert ov.status_code == 200
    assert ov.get_json()["open_reports"] == 1

    res_rep = client.patch(
        f"/api/admin/reports/{rid}",
        headers=h2,
        json={"status": "resolved", "resolution_note": "Reviewed and cleared."},
    )
    assert res_rep.status_code == 200
    assert res_rep.get_json()["report"]["status"] == "resolved"
