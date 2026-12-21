from flask import Blueprint, jsonify, request

from app.errors import APIError
from app.extensions import db
from app.models import Comment, Report, User, Writing
from app.models.base import utcnow
from app.services.writing_service import serialize_writing
from app.utils.auth import get_current_user, role_required

admin_bp = Blueprint("admin", __name__, url_prefix="/api/admin")


@admin_bp.get("/overview")
@role_required("admin", "moderator")
def overview():
    return (
        jsonify(
            {
                "total_users": User.query.count(),
                "active_users": User.query.filter_by(is_active=True).count(),
                "total_writings": Writing.query.count(),
                "published_writings": Writing.query.filter_by(status="published").count(),
                "open_reports": Report.query.filter_by(status="open").count(),
            }
        ),
        200,
    )


@admin_bp.get("/users")
@role_required("admin")
def list_users():
    page = max(request.args.get("page", 1, type=int), 1)
    per_page = min(max(request.args.get("per_page", 20, type=int), 1), 100)
    pagination = User.query.order_by(User.created_at.desc()).paginate(
        page=page, per_page=per_page, error_out=False
    )
    return (
        jsonify(
            {
                "items": [u.to_dict(include_email=True) for u in pagination.items],
                "total": pagination.total,
                "page": pagination.page,
                "pages": pagination.pages,
            }
        ),
        200,
    )


@admin_bp.patch("/users/<int:user_id>")
@role_required("admin")
def update_user(user_id: int):
    target = db.session.get(User, user_id)
    if not target:
        raise APIError("User not found.", 404)

    data = request.get_json(silent=True) or {}
    if "role" in data:
        role = data["role"]
        if role not in {"writer", "moderator", "admin"}:
            raise APIError("Invalid role.", 400)
        target.role = role
    if "is_active" in data:
        target.is_active = bool(data["is_active"])

    db.session.commit()
    return jsonify({"user": target.to_dict(include_email=True)}), 200


@admin_bp.get("/writings")
@role_required("admin", "moderator")
def list_all_writings():
    status = request.args.get("status")
    query = Writing.query
    if status:
        query = query.filter_by(status=status)
    writings = query.order_by(Writing.updated_at.desc()).limit(100).all()
    return (
        jsonify({"items": [serialize_writing(w, include_content=False) for w in writings]}),
        200,
    )


@admin_bp.patch("/writings/<int:writing_id>")
@role_required("admin", "moderator")
def moderate_writing(writing_id: int):
    writing = db.session.get(Writing, writing_id)
    if not writing:
        raise APIError("Writing not found.", 404)
    data = request.get_json(silent=True) or {}
    status = data.get("status")
    if status not in {"draft", "published", "flagged", "archived"}:
        raise APIError("Invalid writing status.", 400)
    writing.status = status
    db.session.commit()
    return jsonify({"writing": serialize_writing(writing, include_content=False)}), 200


@admin_bp.get("/reports")
@role_required("admin", "moderator")
def list_reports():
    status = request.args.get("status")
    query = Report.query
    if status:
        query = query.filter_by(status=status)
    reports = query.order_by(Report.created_at.desc()).limit(100).all()
    items = [
        {
            "id": r.id,
            "reporter_id": r.reporter_id,
            "writing_id": r.writing_id,
            "comment_id": r.comment_id,
            "reason": r.reason,
            "details": r.details,
            "status": r.status,
            "resolution_note": r.resolution_note,
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
        for r in reports
    ]
    return jsonify({"items": items}), 200


@admin_bp.patch("/reports/<int:report_id>")
@role_required("admin", "moderator")
def resolve_report(report_id: int):
    admin_user = get_current_user()
    report = db.session.get(Report, report_id)
    if not report:
        raise APIError("Report not found.", 404)

    data = request.get_json(silent=True) or {}
    status = data.get("status")
    if status not in {"open", "reviewing", "resolved", "dismissed"}:
        raise APIError("Invalid report status.", 400)

    report.status = status
    report.resolution_note = (data.get("resolution_note") or "").strip()[:500]
    if status in {"resolved", "dismissed"}:
        report.resolved_by = admin_user.id
        report.resolved_at = utcnow()
        if data.get("hide_comment") and report.comment_id:
            comment = db.session.get(Comment, report.comment_id)
            if comment:
                comment.is_hidden = True

    db.session.commit()
    return jsonify({"report": {"id": report.id, "status": report.status}}), 200
