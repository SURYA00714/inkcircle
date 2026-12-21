from functools import wraps

from flask_jwt_extended import get_jwt_identity, verify_jwt_in_request

from app.errors import APIError
from app.extensions import db
from app.models import User


def get_current_user() -> User:
    verify_jwt_in_request()
    identity = get_jwt_identity()
    try:
        user_id = int(identity)
    except (TypeError, ValueError):
        raise APIError("Invalid authentication token.", 401)

    user = db.session.get(User, user_id)
    if not user:
        raise APIError("Authenticated user not found.", 401)
    if not user.is_active:
        raise APIError("Account is deactivated. Please contact support.", 403)
    return user


def role_required(*allowed_roles: str):
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            user = get_current_user()
            if allowed_roles and user.role not in allowed_roles:
                raise APIError("Insufficient permissions for this action.", 403)
            return fn(*args, **kwargs)

        return wrapper

    return decorator
