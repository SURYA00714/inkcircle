from werkzeug.security import check_password_hash, generate_password_hash

from app.extensions import db
from app.models.base import JSONType, TimestampMixin


class User(TimestampMixin, db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(255), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(32), default="writer", nullable=False, index=True)
    bio = db.Column(db.Text, default="", nullable=False)
    avatar_url = db.Column(db.String(500), default="", nullable=False)
    preferred_genres = db.Column(JSONType, default=list, nullable=False)
    is_active = db.Column(db.Boolean, default=True, nullable=False)

    writings = db.relationship(
        "Writing", back_populates="author", cascade="all, delete-orphan", lazy="dynamic"
    )
    goals = db.relationship(
        "WritingGoal", back_populates="user", cascade="all, delete-orphan", lazy="dynamic"
    )

    def set_password(self, password: str) -> None:
        self.password_hash = generate_password_hash(password)

    def check_password(self, password: str) -> bool:
        return check_password_hash(self.password_hash, password)

    def to_dict(self, include_email: bool = False) -> dict:
        data = {
            "id": self.id,
            "name": self.name,
            "role": self.role,
            "bio": self.bio,
            "avatar_url": self.avatar_url,
            "preferred_genres": self.preferred_genres or [],
            "is_active": self.is_active,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
        if include_email:
            data["email"] = self.email
        return data
