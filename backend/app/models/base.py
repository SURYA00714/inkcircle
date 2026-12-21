from datetime import datetime, timezone

from sqlalchemy import DateTime, JSON
from sqlalchemy.dialects.postgresql import JSONB

from app.extensions import db

JSONType = JSON().with_variant(JSONB(), "postgresql")


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class TimestampMixin:
    created_at = db.Column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )
    updated_at = db.Column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )
