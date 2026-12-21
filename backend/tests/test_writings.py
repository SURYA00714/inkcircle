import io

import pytest
from docx import Document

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
                "name": "Writer One",
                "email": "writer1@example.com",
                "password": "Password123!",
            },
        )
        token = reg.get_json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}
        yield client, headers
        db.session.remove()
        db.drop_all()


def test_writing_crud_versioning_publish_and_import(auth_client):
    client, headers = auth_client

    # Create
    res = client.post(
        "/api/writings",
        headers=headers,
        json={
            "title": "Autumn Fog",
            "genre": "Literary Fiction",
            "writing_type": "story",
            "content": "<p>The fog rolled across the harbor.</p>",
        },
    )
    assert res.status_code == 201
    writing = res.get_json()["writing"]
    wid = writing["id"]
    assert writing["word_count"] == 6
    assert writing["current_version_number"] == 1

    # Autosave does not increment version
    auto_res = client.patch(
        f"/api/writings/{wid}/autosave",
        headers=headers,
        json={"content": "<p>The silver fog rolled across the harbor.</p>"},
    )
    assert auto_res.status_code == 200
    assert auto_res.get_json()["writing"]["current_version_number"] == 1
    assert auto_res.get_json()["writing"]["word_count"] == 7

    # Explicit save creates v2
    save_res = client.put(
        f"/api/writings/{wid}",
        headers=headers,
        json={
            "content": "<p>The silver fog rolled across the quiet harbor.</p>",
            "change_note": "Added adjective",
        },
    )
    assert save_res.status_code == 200
    assert save_res.get_json()["writing"]["current_version_number"] == 2

    # List versions
    ver_res = client.get(f"/api/writings/{wid}/versions", headers=headers)
    assert ver_res.status_code == 200
    versions = ver_res.get_json()["versions"]
    assert len(versions) == 2
    v1_id = [v for v in versions if v["version_number"] == 1][0]["id"]

    # Restore v1 -> creates v3
    rest_res = client.post(
        f"/api/writings/{wid}/versions/{v1_id}/restore", headers=headers
    )
    assert rest_res.status_code == 200
    assert rest_res.get_json()["writing"]["current_version_number"] == 3
    assert rest_res.get_json()["writing"]["word_count"] == 6

    # Publish & unpublish
    pub = client.post(f"/api/writings/{wid}/publish", headers=headers)
    assert pub.status_code == 200
    assert pub.get_json()["writing"]["status"] == "published"

    unpub = client.post(f"/api/writings/{wid}/unpublish", headers=headers)
    assert unpub.status_code == 200
    assert unpub.get_json()["writing"]["status"] == "draft"

    # Import TXT
    txt_data = {"file": (io.BytesIO(b"First stanza.\nSecond stanza."), "my_poem.txt")}
    txt_res = client.post(
        "/api/writings/import",
        headers=headers,
        data=txt_data,
        content_type="multipart/form-data",
    )
    assert txt_res.status_code == 201
    assert txt_res.get_json()["writing"]["title"] == "my poem"

    # Import DOCX
    doc = Document()
    doc.add_paragraph("Opening paragraph from Word.")
    buf = io.BytesIO()
    doc.save(buf)
    buf.seek(0)
    docx_res = client.post(
        "/api/writings/import",
        headers=headers,
        data={"file": (buf, "essay_draft.docx"), "writing_type": "essay"},
        content_type="multipart/form-data",
    )
    assert docx_res.status_code == 201
    assert docx_res.get_json()["writing"]["writing_type"] == "essay"
