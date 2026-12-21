from flask import Blueprint, jsonify, request
from flask_jwt_extended import (
    create_access_token,
    set_access_cookies,
    unset_jwt_cookies,
)

from app.errors import APIError
from app.extensions import db, limiter
from app.models import User, Writing
from app.services.auth_service import (
    authenticate_user,
    register_user,
    update_user_profile,
)
from app.utils.auth import get_current_user

auth_bp = Blueprint("auth", __name__, url_prefix="/api")


@auth_bp.post("/auth/register")
@limiter.limit("10 per minute")
def register():
    data = request.get_json(silent=True) or {}
    user = register_user(
        name=data.get("name", ""),
        email=data.get("email", ""),
        password=data.get("password", ""),
        bio=data.get("bio", ""),
        preferred_genres=data.get("preferred_genres"),
    )
    token = create_access_token(identity=str(user.id))
    resp = jsonify({"user": user.to_dict(include_email=True), "access_token": token})
    set_access_cookies(resp, token)
    return resp, 201


@auth_bp.post("/auth/login")
@limiter.limit("15 per minute")
def login():
    data = request.get_json(silent=True) or {}
    user = authenticate_user(
        email=data.get("email", ""),
        password=data.get("password", ""),
    )
    token = create_access_token(identity=str(user.id))
    resp = jsonify({"user": user.to_dict(include_email=True), "access_token": token})
    set_access_cookies(resp, token)
    return resp, 200


@auth_bp.post("/auth/logout")
def logout():
    resp = jsonify({"message": "Logged out successfully."})
    unset_jwt_cookies(resp)
    return resp, 200


@auth_bp.post("/auth/quick-login")
@limiter.limit("30 per minute")
def quick_login():
    from app.seed import seed_initial_data

    data = request.get_json(silent=True) or {}
    role_key = (data.get("role") or "writer").strip().lower()
    seeded = seed_initial_data()
    user = seeded["admin"] if role_key == "admin" else seeded["writer"]
    token = create_access_token(identity=str(user.id))
    resp = jsonify({"user": user.to_dict(include_email=True), "access_token": token})
    set_access_cookies(resp, token)
    return resp, 200


@auth_bp.get("/auth/me")
def me():
    user = get_current_user()
    return jsonify({"user": user.to_dict(include_email=True)}), 200


@auth_bp.put("/auth/profile")
def update_profile():
    user = get_current_user()
    data = request.get_json(silent=True) or {}
    updated = update_user_profile(user, data)
    return jsonify({"user": updated.to_dict(include_email=True)}), 200


@auth_bp.get("/users/<int:user_id>")
def public_profile(user_id: int):
    user = db.session.get(User, user_id)
    if not user or not user.is_active:
        raise APIError("Author not found.", 404)

    published_count = Writing.query.filter_by(user_id=user.id, status="published").count()
    profile = user.to_dict(include_email=False)
    profile["published_count"] = published_count
    return jsonify({"user": profile}), 200
