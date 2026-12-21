from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity, verify_jwt_in_request
from sqlalchemy import func, or_

from app.errors import APIError
from app.extensions import db
from app.models import Bookmark, Comment, Like, Rating, Report, Writing
from app.services.writing_service import serialize_writing
from app.utils.auth import get_current_user

community_bp = Blueprint("community", __name__, url_prefix="/api/community")


def _optional_user_id() -> int | None:
    try:
        verify_jwt_in_request(optional=True)
        identity = get_jwt_identity()
        return int(identity) if identity is not None else None
    except Exception:
        return None


def _writing_metrics(writing_id: int) -> dict:
    avg_rating, rating_count = (
        db.session.query(func.avg(Rating.score), func.count(Rating.id))
        .filter(Rating.writing_id == writing_id)
        .first()
    )
    likes_count = Like.query.filter_by(writing_id=writing_id).count()
    comments_count = Comment.query.filter_by(
        writing_id=writing_id, is_hidden=False
    ).count()
    return {
        "avg_rating": round(float(avg_rating), 2) if avg_rating is not None else 0.0,
        "rating_count": int(rating_count or 0),
        "likes_count": likes_count,
        "comments_count": comments_count,
    }


def _serialize_comment(comment: Comment) -> dict:
    return {
        "id": comment.id,
        "writing_id": comment.writing_id,
        "user_id": comment.user_id,
        "author_name": comment.author.name if comment.author else "Anonymous",
        "parent_id": comment.parent_id,
        "body": comment.body,
        "is_constructive_feedback": comment.is_constructive_feedback,
        "created_at": comment.created_at.isoformat() if comment.created_at else None,
        "replies": [
            _serialize_comment(r) for r in comment.replies if not r.is_hidden
        ],
    }


@community_bp.get("/writings")
def public_feed():
    page = max(request.args.get("page", 1, type=int), 1)
    per_page = min(max(request.args.get("per_page", 12, type=int), 1), 50)
    genre = (request.args.get("genre") or "").strip()
    writing_type = (request.args.get("writing_type") or "").strip().lower()
    search = (request.args.get("q") or "").strip()
    author_id = request.args.get("author_id", type=int)

    query = Writing.query.filter_by(status="published")
    if genre:
        query = query.filter(Writing.genre.ilike(genre))
    if writing_type:
        query = query.filter_by(writing_type=writing_type)
    if author_id:
        query = query.filter_by(user_id=author_id)
    if search:
        like_expr = f"%{search}%"
        query = query.filter(
            or_(
                Writing.title.ilike(like_expr),
                Writing.summary.ilike(like_expr),
                Writing.plain_text.ilike(like_expr),
                Writing.genre.ilike(like_expr),
            )
        )

    pagination = query.order_by(Writing.published_at.desc(), Writing.id.desc()).paginate(
        page=page, per_page=per_page, error_out=False
    )

    items = []
    for w in pagination.items:
        item = serialize_writing(w, include_content=False)
        item["excerpt"] = (w.plain_text[:220] + "...") if len(w.plain_text) > 220 else w.plain_text
        item.update(_writing_metrics(w.id))
        items.append(item)

    return (
        jsonify(
            {
                "items": items,
                "page": pagination.page,
                "per_page": pagination.per_page,
                "total": pagination.total,
                "pages": pagination.pages,
            }
        ),
        200,
    )


@community_bp.get("/writings/<int:writing_id>")
def story_detail(writing_id: int):
    writing = Writing.query.filter_by(id=writing_id, status="published").first()
    if not writing:
        raise APIError("Published writing not found.", 404)

    data = serialize_writing(writing, include_content=True)
    data.update(_writing_metrics(writing.id))

    uid = _optional_user_id()
    data["viewer_liked"] = (
        Like.query.filter_by(writing_id=writing.id, user_id=uid).first() is not None
        if uid
        else False
    )
    data["viewer_bookmarked"] = (
        Bookmark.query.filter_by(writing_id=writing.id, user_id=uid).first() is not None
        if uid
        else False
    )
    viewer_rating = (
        Rating.query.filter_by(writing_id=writing.id, user_id=uid).first()
        if uid
        else None
    )
    data["viewer_rating"] = viewer_rating.score if viewer_rating else None

    top_comments = (
        Comment.query.filter_by(writing_id=writing.id, parent_id=None, is_hidden=False)
        .order_by(Comment.created_at.desc())
        .all()
    )
    data["comments"] = [_serialize_comment(c) for c in top_comments]
    return jsonify({"writing": data}), 200


@community_bp.post("/writings/<int:writing_id>/comments")
def add_comment(writing_id: int):
    user = get_current_user()
    writing = Writing.query.filter_by(id=writing_id, status="published").first()
    if not writing:
        raise APIError("Published writing not found.", 404)

    data = request.get_json(silent=True) or {}
    body = (data.get("body") or "").strip()
    if not body:
        raise APIError("Comment text is required.", 400)

    parent_id = data.get("parent_id")
    if parent_id is not None:
        parent = Comment.query.filter_by(id=parent_id, writing_id=writing.id).first()
        if not parent:
            raise APIError("Parent comment not found.", 404)

    comment = Comment(
        writing_id=writing.id,
        user_id=user.id,
        parent_id=parent_id,
        body=body[:2000],
        is_constructive_feedback=bool(data.get("is_constructive_feedback", False)),
    )
    db.session.add(comment)
    db.session.commit()
    return jsonify({"comment": _serialize_comment(comment)}), 201


@community_bp.post("/writings/<int:writing_id>/rate")
def rate_writing(writing_id: int):
    user = get_current_user()
    writing = Writing.query.filter_by(id=writing_id, status="published").first()
    if not writing:
        raise APIError("Published writing not found.", 404)

    data = request.get_json(silent=True) or {}
    score = data.get("score")
    if not isinstance(score, int) or score < 1 or score > 5:
        raise APIError("Rating score must be an integer between 1 and 5.", 400)

    existing = Rating.query.filter_by(writing_id=writing.id, user_id=user.id).first()
    if existing:
        existing.score = score
    else:
        db.session.add(Rating(writing_id=writing.id, user_id=user.id, score=score))
    db.session.commit()

    metrics = _writing_metrics(writing.id)
    metrics["viewer_rating"] = score
    return jsonify(metrics), 200


@community_bp.post("/writings/<int:writing_id>/like")
def toggle_like(writing_id: int):
    user = get_current_user()
    writing = Writing.query.filter_by(id=writing_id, status="published").first()
    if not writing:
        raise APIError("Published writing not found.", 404)

    existing = Like.query.filter_by(writing_id=writing.id, user_id=user.id).first()
    if existing:
        db.session.delete(existing)
        liked = False
    else:
        db.session.add(Like(writing_id=writing.id, user_id=user.id))
        liked = True
    db.session.commit()

    return (
        jsonify(
            {
                "liked": liked,
                "likes_count": Like.query.filter_by(writing_id=writing.id).count(),
            }
        ),
        200,
    )


@community_bp.post("/writings/<int:writing_id>/bookmark")
def toggle_bookmark(writing_id: int):
    user = get_current_user()
    writing = Writing.query.filter_by(id=writing_id, status="published").first()
    if not writing:
        raise APIError("Published writing not found.", 404)

    existing = Bookmark.query.filter_by(writing_id=writing.id, user_id=user.id).first()
    if existing:
        db.session.delete(existing)
        bookmarked = False
    else:
        db.session.add(Bookmark(writing_id=writing.id, user_id=user.id))
        bookmarked = True
    db.session.commit()
    return jsonify({"bookmarked": bookmarked}), 200


@community_bp.get("/bookmarks")
def list_bookmarks():
    user = get_current_user()
    bookmarks = (
        Bookmark.query.filter_by(user_id=user.id)
        .order_by(Bookmark.created_at.desc())
        .all()
    )
    items = []
    for b in bookmarks:
        if b.writing and b.writing.status == "published":
            item = serialize_writing(b.writing, include_content=False)
            item.update(_writing_metrics(b.writing.id))
            items.append(item)
    return jsonify({"items": items}), 200


@community_bp.post("/reports")
def create_report():
    user = get_current_user()
    data = request.get_json(silent=True) or {}
    writing_id = data.get("writing_id")
    comment_id = data.get("comment_id")
    reason = (data.get("reason") or "").strip()

    if not writing_id and not comment_id:
        raise APIError("writing_id or comment_id is required.", 400)
    if not reason:
        raise APIError("Report reason is required.", 400)

    report = Report(
        reporter_id=user.id,
        writing_id=writing_id,
        comment_id=comment_id,
        reason=reason[:120],
        details=(data.get("details") or "").strip()[:1000],
    )
    db.session.add(report)
    db.session.commit()
    return jsonify({"report": {"id": report.id, "status": report.status}}), 201
