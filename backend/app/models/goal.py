from sqlalchemy import Date

from app.extensions import db
from app.models.base import TimestampMixin


class WritingGoal(TimestampMixin, db.Model):
    __tablename__ = "writing_goals"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(
        db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    title = db.Column(db.String(160), nullable=False)
    target_words = db.Column(db.Integer, default=1000, nullable=False)
    target_writings = db.Column(db.Integer, default=1, nullable=False)
    period = db.Column(db.String(32), default="weekly", nullable=False)
    start_date = db.Column(Date, nullable=False)
    end_date = db.Column(Date, nullable=False)
    is_active = db.Column(db.Boolean, default=True, nullable=False)

    user = db.relationship("User", back_populates="goals")
