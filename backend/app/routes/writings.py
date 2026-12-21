from flask import Blueprint, jsonify, request

from app.extensions import db
from app.models import Writing, WritingVersion
from app.services.writing_service import (
    create_writing,
    extract_uploaded_document,
    get_owned_writing,
    restore_writing_version,
    serialize_version,
    serialize_writing,
    set_publish_status,
    update_writing,
)
from app.utils.auth import get_current_user

writings_bp = Blueprint("writings", __name__, url_prefix="/api/writings")


@writings_bp.get("")
def list_my_writings():
    user = get_current_user()
    page = max(request.args.get("page", 1, type=int), 1)
    per_page = min(max(request.args.get("per_page", 12, type=int), 1), 50)
    status = request.args.get("status")
    writing_type = request.args.get("writing_type")

    query = Writing.query.filter_by(user_id=user.id)
    if status:
        query = query.filter_by(status=status)
    if writing_type:
        query = query.filter_by(writing_type=writing_type)

    pagination = query.order_by(Writing.updated_at.desc()).paginate(
        page=page, per_page=per_page, error_out=False
    )
    return (
        jsonify(
            {
                "items": [serialize_writing(w, include_content=False) for w in pagination.items],
                "page": pagination.page,
                "per_page": pagination.per_page,
                "total": pagination.total,
                "pages": pagination.pages,
            }
        ),
        200,
    )


@writings_bp.post("")
def create():
    user = get_current_user()
    data = request.get_json(silent=True) or {}
    writing = create_writing(user.id, data)
    return jsonify({"writing": serialize_writing(writing)}), 201


@writings_bp.post("/import")
def import_file():
    user = get_current_user()
    uploaded = request.files.get("file")
    extracted = extract_uploaded_document(uploaded)

    if request.form.get("create_draft", "true").lower() == "true":
        writing = create_writing(
            user.id,
            {
                "title": request.form.get("title") or extracted["suggested_title"],
                "genre": request.form.get("genre") or "General",
                "writing_type": request.form.get("writing_type") or "story",
                "content": extracted["content"],
                "plain_text": extracted["plain_text"],
                "change_note": f"Imported from {uploaded.filename}",
            },
        )
        return jsonify({"writing": serialize_writing(writing)}), 201

    return jsonify({"imported": extracted}), 200


@writings_bp.get("/<int:writing_id>")
def get_writing(writing_id: int):
    user = get_current_user()
    writing = get_owned_writing(writing_id, user.id)
    return jsonify({"writing": serialize_writing(writing)}), 200


@writings_bp.put("/<int:writing_id>")
def save_writing(writing_id: int):
    user = get_current_user()
    writing = get_owned_writing(writing_id, user.id)
    data = request.get_json(silent=True) or {}
    updated = update_writing(writing, data, create_version=True)
    return jsonify({"writing": serialize_writing(updated)}), 200


@writings_bp.patch("/<int:writing_id>/autosave")
def autosave_writing(writing_id: int):
    user = get_current_user()
    writing = get_owned_writing(writing_id, user.id)
    data = request.get_json(silent=True) or {}
    updated = update_writing(writing, data, create_version=False)
    return jsonify({"writing": serialize_writing(updated)}), 200


@writings_bp.delete("/<int:writing_id>")
def delete_writing(writing_id: int):
    user = get_current_user()
    writing = get_owned_writing(writing_id, user.id)
    db.session.delete(writing)
    db.session.commit()
    return jsonify({"message": "Writing deleted."}), 200


@writings_bp.post("/<int:writing_id>/publish")
def publish_writing(writing_id: int):
    user = get_current_user()
    writing = get_owned_writing(writing_id, user.id)
    updated = set_publish_status(writing, True)
    return jsonify({"writing": serialize_writing(updated)}), 200


@writings_bp.post("/<int:writing_id>/unpublish")
def unpublish_writing(writing_id: int):
    user = get_current_user()
    writing = get_owned_writing(writing_id, user.id)
    updated = set_publish_status(writing, False)
    return jsonify({"writing": serialize_writing(updated)}), 200


@writings_bp.get("/<int:writing_id>/versions")
def list_versions(writing_id: int):
    user = get_current_user()
    writing = get_owned_writing(writing_id, user.id)
    versions = (
        WritingVersion.query.filter_by(writing_id=writing.id)
        .order_by(WritingVersion.version_number.desc())
        .all()
    )
    return jsonify({"versions": [serialize_version(v) for v in versions]}), 200


@writings_bp.post("/<int:writing_id>/versions/<int:version_id>/restore")
def restore_version(writing_id: int, version_id: int):
    user = get_current_user()
    writing = get_owned_writing(writing_id, user.id)
    restored = restore_writing_version(writing, version_id)
    return jsonify({"writing": serialize_writing(restored)}), 200
