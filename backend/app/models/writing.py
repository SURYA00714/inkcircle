from sqlalchemy import DateTime, UniqueConstraint

from app.extensions import db
from app.models.base import JSONType, TimestampMixin, utcnow


class Writing(TimestampMixin, db.Model):
    __tablename__ = "writings"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(
        db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    title = db.Column(db.String(255), nullable=False)
    genre = db.Column(db.String(80), nullable=False, index=True)
    writing_type = db.Column(db.String(32), default="story", nullable=False, index=True)
    summary = db.Column(db.Text, default="", nullable=False)
    content = db.Column(db.Text, default="", nullable=False)
    plain_text = db.Column(db.Text, default="", nullable=False)
    word_count = db.Column(db.Integer, default=0, nullable=False)
    char_count = db.Column(db.Integer, default=0, nullable=False)
    status = db.Column(db.String(32), default="draft", nullable=False, index=True)
    current_version_number = db.Column(db.Integer, default=1, nullable=False)
    published_at = db.Column(DateTime(timezone=True), nullable=True)

    author = db.relationship("User", back_populates="writings")
    versions = db.relationship(
        "WritingVersion",
        back_populates="writing",
        cascade="all, delete-orphan",
        order_by="WritingVersion.version_number.desc()",
    )
    feedback_reports = db.relationship(
        "AIFeedback",
        back_populates="writing",
        cascade="all, delete-orphan",
        order_by="AIFeedback.created_at.desc()",
    )
    comments = db.relationship(
        "Comment", back_populates="writing", cascade="all, delete-orphan"
    )
    ratings = db.relationship(
        "Rating", back_populates="writing", cascade="all, delete-orphan"
    )
    likes = db.relationship(
        "Like", back_populates="writing", cascade="all, delete-orphan"
    )
    bookmarks = db.relationship(
        "Bookmark", back_populates="writing", cascade="all, delete-orphan"
    )


class WritingVersion(db.Model):
    __tablename__ = "writing_versions"
    __table_args__ = (
        UniqueConstraint("writing_id", "version_number", name="uq_writing_version_num"),
    )

    id = db.Column(db.Integer, primary_key=True)
    writing_id = db.Column(
        db.Integer, db.ForeignKey("writings.id", ondelete="CASCADE"), nullable=False, index=True
    )
    version_number = db.Column(db.Integer, nullable=False)
    title = db.Column(db.String(255), nullable=False)
    content = db.Column(db.Text, nullable=False)
    plain_text = db.Column(db.Text, nullable=False)
    word_count = db.Column(db.Integer, default=0, nullable=False)
    char_count = db.Column(db.Integer, default=0, nullable=False)
    change_note = db.Column(db.String(255), default="", nullable=False)
    created_at = db.Column(DateTime(timezone=True), default=utcnow, nullable=False)

    writing = db.relationship("Writing", back_populates="versions")
    feedback_reports = db.relationship(
        "AIFeedback", back_populates="version", cascade="all, delete-orphan"
    )


class AIFeedback(db.Model):
    __tablename__ = "ai_feedback"

    id = db.Column(db.Integer, primary_key=True)
    writing_id = db.Column(
        db.Integer, db.ForeignKey("writings.id", ondelete="CASCADE"), nullable=False, index=True
    )
    version_id = db.Column(
        db.Integer,
        db.ForeignKey("writing_versions.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    user_id = db.Column(
        db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    feedback_type = db.Column(db.String(40), default="comprehensive", nullable=False)
    feedback_tone = db.Column(db.String(40), default="editorial", nullable=False)
    grammar_score = db.Column(db.Float, default=0.0, nullable=False)
    style_score = db.Column(db.Float, default=0.0, nullable=False)
    clarity_score = db.Column(db.Float, default=0.0, nullable=False)
    overall_score = db.Column(db.Float, default=0.0, nullable=False)
    summary = db.Column(db.Text, default="", nullable=False)
    suggestions = db.Column(JSONType, default=list, nullable=False)
    analysis_payload = db.Column(JSONType, default=dict, nullable=False)
    created_at = db.Column(DateTime(timezone=True), default=utcnow, nullable=False)

    writing = db.relationship("Writing", back_populates="feedback_reports")
    version = db.relationship("WritingVersion", back_populates="feedback_reports")
