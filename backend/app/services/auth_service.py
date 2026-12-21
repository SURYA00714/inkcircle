import re

from app.errors import APIError
from app.extensions import db
from app.models import User

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def register_user(
    name: str,
    email: str,
    password: str,
    bio: str = "",
    preferred_genres: list[str] | None = None,
) -> User:
    clean_name = (name or "").strip()
    clean_email = (email or "").strip().lower()

    if len(clean_name) < 2 or len(clean_name) > 120:
        raise APIError("Name must be between 2 and 120 characters.", 400)
    if not EMAIL_RE.match(clean_email):
        raise APIError("Please provide a valid email address.", 400)
    if not password or len(password) < 8:
        raise APIError("Password must be at least 8 characters long.", 400)

    existing = User.query.filter_by(email=clean_email).first()
    if existing:
        raise APIError("An account with this email already exists.", 409)

    user = User(
        name=clean_name,
        email=clean_email,
        role="writer",
        bio=(bio or "").strip()[:1000],
        preferred_genres=preferred_genres if isinstance(preferred_genres, list) else [],
    )
    user.set_password(password)
    db.session.add(user)
    db.session.commit()
    return user


def authenticate_user(email: str, password: str) -> User:
    clean_email = (email or "").strip().lower()
    if not clean_email or not password:
        raise APIError("Email and password are required.", 400)

    user = User.query.filter_by(email=clean_email).first()
    if not user or not user.check_password(password):
        raise APIError("Invalid email or password.", 401)
    if not user.is_active:
        raise APIError("Account is deactivated. Please contact an administrator.", 403)
    return user


def update_user_profile(user: User, payload: dict) -> User:
    if "name" in payload:
        clean_name = (payload["name"] or "").strip()
        if len(clean_name) < 2 or len(clean_name) > 120:
            raise APIError("Name must be between 2 and 120 characters.", 400)
        user.name = clean_name

    if "bio" in payload:
        user.bio = (payload["bio"] or "").strip()[:1000]

    if "avatar_url" in payload:
        user.avatar_url = (payload["avatar_url"] or "").strip()[:500]

    if "preferred_genres" in payload:
        genres = payload["preferred_genres"]
        if not isinstance(genres, list):
            raise APIError("preferred_genres must be a list.", 400)
        user.preferred_genres = [str(g).strip()[:50] for g in genres if str(g).strip()][:10]

    if "new_password" in payload and payload["new_password"]:
        current_password = payload.get("current_password", "")
        if not user.check_password(current_password):
            raise APIError("Current password is incorrect.", 400)
        if len(payload["new_password"]) < 8:
            raise APIError("New password must be at least 8 characters long.", 400)
        user.set_password(payload["new_password"])

    db.session.commit()
    return user
