from flask import Blueprint, jsonify, request

from app.extensions import limiter
from app.models import AIFeedback
from app.services.ai_service import (
    analyze_writing,
    get_ai_status,
    serialize_feedback,
    update_suggestion_status,
)
from app.services.writing_service import get_owned_writing
from app.utils.auth import get_current_user

ai_bp = Blueprint("ai", __name__, url_prefix="/api/ai")


@ai_bp.get("/status")
def ai_status():
    return jsonify(get_ai_status()), 200


@ai_bp.post("/analyze/<int:writing_id>")
@limiter.limit("20 per minute")
def analyze(writing_id: int):
    user = get_current_user()
    writing = get_owned_writing(writing_id, user.id)
    data = request.get_json(silent=True) or {}
    feedback = analyze_writing(
        writing,
        feedback_type=data.get("feedback_type", "comprehensive"),
        feedback_tone=data.get("feedback_tone", "editorial"),
    )
    return jsonify({"feedback": serialize_feedback(feedback)}), 201


@ai_bp.get("/history/<int:writing_id>")
def feedback_history(writing_id: int):
    user = get_current_user()
    writing = get_owned_writing(writing_id, user.id)
    reports = (
        AIFeedback.query.filter_by(writing_id=writing.id)
        .order_by(AIFeedback.created_at.desc())
        .all()
    )
    return jsonify({"reports": [serialize_feedback(r) for r in reports]}), 200


@ai_bp.patch("/feedback/<int:feedback_id>/suggestions/<suggestion_id>")
def decide_suggestion(feedback_id: int, suggestion_id: str):
    user = get_current_user()
    data = request.get_json(silent=True) or {}
    fb = update_suggestion_status(
        feedback_id=feedback_id,
        suggestion_id=suggestion_id,
        user_id=user.id,
        status=data.get("status", ""),
    )
    return jsonify({"feedback": serialize_feedback(fb)}), 200
