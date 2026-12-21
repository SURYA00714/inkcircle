from datetime import date, timedelta

from flask import Blueprint, jsonify, request

from app.errors import APIError
from app.extensions import db
from app.models import AIFeedback, Writing, WritingGoal
from app.utils.auth import get_current_user

analytics_bp = Blueprint("analytics", __name__, url_prefix="/api/analytics")


def _serialize_goal(goal: WritingGoal, current_words: int, current_writings: int) -> dict:
    word_pct = min(100.0, round((current_words / goal.target_words) * 100, 1)) if goal.target_words > 0 else 100.0
    writing_pct = min(100.0, round((current_writings / goal.target_writings) * 100, 1)) if goal.target_writings > 0 else 100.0
    return {
        "id": goal.id,
        "title": goal.title,
        "target_words": goal.target_words,
        "target_writings": goal.target_writings,
        "period": goal.period,
        "start_date": goal.start_date.isoformat(),
        "end_date": goal.end_date.isoformat(),
        "is_active": goal.is_active,
        "current_words": current_words,
        "current_writings": current_writings,
        "word_progress_pct": word_pct,
        "writing_progress_pct": writing_pct,
    }


@analytics_bp.get("/progress")
def progress_summary():
    user = get_current_user()
    writings = Writing.query.filter_by(user_id=user.id).order_by(Writing.updated_at.asc()).all()
    feedbacks = (
        AIFeedback.query.filter_by(user_id=user.id)
        .order_by(AIFeedback.created_at.asc())
        .all()
    )

    total_writings = len(writings)
    total_published = sum(1 for w in writings if w.status == "published")
    total_words = sum(w.word_count for w in writings)

    score_trends = [
        {
            "date": fb.created_at.strftime("%Y-%m-%d") if fb.created_at else "",
            "writing_id": fb.writing_id,
            "grammar_score": fb.grammar_score,
            "style_score": fb.style_score,
            "clarity_score": fb.clarity_score,
            "overall_score": fb.overall_score,
        }
        for fb in feedbacks[-20:]
    ]

    activity_map: dict[str, int] = {}
    for w in writings:
        day = (w.updated_at or w.created_at).strftime("%Y-%m-%d")
        activity_map[day] = activity_map.get(day, 0) + w.word_count

    writing_activity = [
        {"date": d, "words": words} for d, words in sorted(activity_map.items())[-14:]
    ]

    avg_overall = (
        round(sum(fb.overall_score for fb in feedbacks) / len(feedbacks), 1)
        if feedbacks
        else 0.0
    )

    return (
        jsonify(
            {
                "summary": {
                    "total_writings": total_writings,
                    "total_published": total_published,
                    "total_drafts": total_writings - total_published,
                    "total_words": total_words,
                    "total_ai_reports": len(feedbacks),
                    "average_ai_score": avg_overall,
                },
                "score_trends": score_trends,
                "writing_activity": writing_activity,
            }
        ),
        200,
    )


@analytics_bp.get("/goals")
def list_goals():
    user = get_current_user()
    goals = WritingGoal.query.filter_by(user_id=user.id).order_by(WritingGoal.created_at.desc()).all()
    writings = Writing.query.filter_by(user_id=user.id).all()

    items = []
    for g in goals:
        in_window = [
            w
            for w in writings
            if w.created_at and g.start_date <= w.created_at.date() <= g.end_date
        ]
        items.append(
            _serialize_goal(
                g,
                current_words=sum(w.word_count for w in in_window),
                current_writings=len(in_window),
            )
        )
    return jsonify({"goals": items}), 200


@analytics_bp.post("/goals")
def create_goal():
    user = get_current_user()
    data = request.get_json(silent=True) or {}
    title = (data.get("title") or "").strip()
    if not title:
        raise APIError("Goal title is required.", 400)

    period = data.get("period", "weekly")
    if period not in {"daily", "weekly", "monthly"}:
        raise APIError("Period must be daily, weekly, or monthly.", 400)

    target_words = max(int(data.get("target_words", 1000)), 1)
    target_writings = max(int(data.get("target_writings", 1)), 1)

    start = date.today()
    days = {"daily": 1, "weekly": 7, "monthly": 30}[period]
    end = start + timedelta(days=days)

    goal = WritingGoal(
        user_id=user.id,
        title=title[:160],
        target_words=target_words,
        target_writings=target_writings,
        period=period,
        start_date=start,
        end_date=end,
    )
    db.session.add(goal)
    db.session.commit()
    return jsonify({"goal": _serialize_goal(goal, 0, 0)}), 201


@analytics_bp.delete("/goals/<int:goal_id>")
def delete_goal(goal_id: int):
    user = get_current_user()
    goal = WritingGoal.query.filter_by(id=goal_id, user_id=user.id).first()
    if not goal:
        raise APIError("Goal not found.", 404)
    db.session.delete(goal)
    db.session.commit()
    return jsonify({"message": "Goal deleted."}), 200
