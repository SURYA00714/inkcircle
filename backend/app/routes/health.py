from flask import Blueprint, jsonify
from sqlalchemy import text

from app.extensions import db

health_bp = Blueprint("health", __name__, url_prefix="/api")


@health_bp.get("/health")
def health_check():
    db_status = "ok"
    try:
        db.session.execute(text("SELECT 1"))
    except Exception:
        db_status = "error"

    status_code = 200 if db_status == "ok" else 503
    return (
        jsonify(
            {
                "status": "ok" if db_status == "ok" else "degraded",
                "service": "inkcircle-api",
                "database": db_status,
            }
        ),
        status_code,
    )
