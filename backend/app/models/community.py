from sqlalchemy import CheckConstraint, DateTime, UniqueConstraint

from app.extensions import db
from app.models.base import TimestampMixin, utcnow


class Comment(TimestampMixin, db.Model):
    __tablename__ = "comments"

    id = db.Column(db.Integer, primary_key=True)
    writing_id = db.Column(
        db.Integer, db.ForeignKey("writings.id", ondelete="CASCADE"), nullable=False, index=True
    )
    user_id = db.Column(
        db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    parent_id = db.Column(
        db.Integer, db.ForeignKey("comments.id", ondelete="CASCADE"), nullable=True, index=True
    )
    body = db.Column(db.Text, nullable=False)
    is_constructive_feedback = db.Column(db.Boolean, default=False, nullable=False)
    is_hidden = db.Column(db.Boolean, default=False, nullable=False)

    writing = db.relationship("Writing", back_populates="comments")
    author = db.relationship("User")
    replies = db.relationship(
        "Comment",
        backref=db.backref("parent", remote_side=[id]),
        cascade="all, delete-orphan",
    )


class Rating(TimestampMixin, db.Model):
    __tablename__ = "ratings"
    __table_args__ = (
        UniqueConstraint("writing_id", "user_id", name="uq_rating_writing_user"),
        CheckConstraint("score >= 1 AND score <= 5", name="ck_rating_score_range"),
    )

    id = db.Column(db.Integer, primary_key=True)
    writing_id = db.Column(
        db.Integer, db.ForeignKey("writings.id", ondelete="CASCADE"), nullable=False, index=True
    )
    user_id = db.Column(
        db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    score = db.Column(db.Integer, nullable=False)

    writing = db.relationship("Writing", back_populates="ratings")


class Like(db.Model):
    __tablename__ = "likes"
    __table_args__ = (
        UniqueConstraint("writing_id", "user_id", name="uq_like_writing_user"),
    )

    id = db.Column(db.Integer, primary_key=True)
    writing_id = db.Column(
        db.Integer, db.ForeignKey("writings.id", ondelete="CASCADE"), nullable=False, index=True
    )
    user_id = db.Column(
        db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    created_at = db.Column(DateTime(timezone=True), default=utcnow, nullable=False)

    writing = db.relationship("Writing", back_populates="likes")


class Bookmark(db.Model):
    __tablename__ = "bookmarks"
    __table_args__ = (
        UniqueConstraint("writing_id", "user_id", name="uq_bookmark_writing_user"),
    )

    id = db.Column(db.Integer, primary_key=True)
    writing_id = db.Column(
        db.Integer, db.ForeignKey("writings.id", ondelete="CASCADE"), nullable=False, index=True
    )
    user_id = db.Column(
        db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    created_at = db.Column(DateTime(timezone=True), default=utcnow, nullable=False)

    writing = db.relationship("Writing", back_populates="bookmarks")


class Report(db.Model):
    __tablename__ = "reports"

    id = db.Column(db.Integer, primary_key=True)
    reporter_id = db.Column(
        db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    writing_id = db.Column(
        db.Integer, db.ForeignKey("writings.id", ondelete="CASCADE"), nullable=True, index=True
    )
    comment_id = db.Column(
        db.Integer, db.ForeignKey("comments.id", ondelete="CASCADE"), nullable=True, index=True
    )
    reason = db.Column(db.String(120), nullable=False)
    details = db.Column(db.Text, default="", nullable=False)
    status = db.Column(db.String(32), default="open", nullable=False, index=True)
    resolved_by = db.Column(
        db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    resolution_note = db.Column(db.Text, default="", nullable=False)
    created_at = db.Column(DateTime(timezone=True), default=utcnow, nullable=False)
    resolved_at = db.Column(DateTime(timezone=True), nullable=True)
