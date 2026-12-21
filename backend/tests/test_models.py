from datetime import date, timedelta

import pytest
from sqlalchemy.exc import IntegrityError

from app import create_app
from app.extensions import db
from app.models import (
    AIFeedback,
    Bookmark,
    Comment,
    Like,
    Rating,
    Report,
    User,
    Writing,
    WritingGoal,
    WritingVersion,
)


@pytest.fixture()
def app():
    application = create_app("testing")
    with application.app_context():
        db.create_all()
        yield application
        db.session.remove()
        db.drop_all()


def test_full_model_relationships_and_constraints(app):
    user = User(name="Sachin S", email="sachin@example.com", role="writer")
    user.set_password("StrongPass123!")
    assert user.check_password("StrongPass123!")
    assert not user.check_password("WrongPass")
    db.session.add(user)
    db.session.flush()

    writing = Writing(
        user_id=user.id,
        title="The Midnight Library",
        genre="Literary Fiction",
        writing_type="story",
        content="<p>Once upon a midnight dreary.</p>",
        plain_text="Once upon a midnight dreary.",
        word_count=5,
        char_count=28,
        status="published",
    )
    db.session.add(writing)
    db.session.flush()

    version = WritingVersion(
        writing_id=writing.id,
        version_number=1,
        title=writing.title,
        content=writing.content,
        plain_text=writing.plain_text,
        word_count=writing.word_count,
        char_count=writing.char_count,
        change_note="Initial draft",
    )
    db.session.add(version)
    db.session.flush()

    feedback = AIFeedback(
        writing_id=writing.id,
        version_id=version.id,
        user_id=user.id,
        feedback_type="comprehensive",
        feedback_tone="editorial",
        grammar_score=92.0,
        style_score=88.0,
        clarity_score=90.0,
        overall_score=90.0,
        summary="Strong opening rhythm.",
        suggestions=[
            {
                "id": "s1",
                "category": "style",
                "original_text": "Once upon a midnight dreary.",
                "suggested_text": "On a dreary midnight, the ink still wet.",
                "explanation": "Avoids cliché opening.",
                "status": "pending",
            }
        ],
    )
    db.session.add(feedback)

    comment = Comment(
        writing_id=writing.id,
        user_id=user.id,
        body="Compelling opening!",
        is_constructive_feedback=True,
    )
    db.session.add(comment)
    db.session.flush()

    reply = Comment(
        writing_id=writing.id,
        user_id=user.id,
        parent_id=comment.id,
        body="Thank you!",
    )
    db.session.add(reply)

    rating = Rating(writing_id=writing.id, user_id=user.id, score=5)
    like = Like(writing_id=writing.id, user_id=user.id)
    bookmark = Bookmark(writing_id=writing.id, user_id=user.id)
    goal = WritingGoal(
        user_id=user.id,
        title="Weekly 2000 words",
        target_words=2000,
        target_writings=2,
        period="weekly",
        start_date=date.today(),
        end_date=date.today() + timedelta(days=7),
    )
    report = Report(
        reporter_id=user.id,
        writing_id=writing.id,
        reason="Spam check",
        details="Test report",
    )
    db.session.add_all([rating, like, bookmark, goal, report])
    db.session.commit()

    assert writing.versions[0].id == version.id
    assert version.feedback_reports[0].id == feedback.id
    assert len(comment.replies) == 1

    # Duplicate like should violate unique constraint
    db.session.add(Like(writing_id=writing.id, user_id=user.id))
    with pytest.raises(IntegrityError):
        db.session.commit()
    db.session.rollback()

    # Out-of-range rating should violate check constraint
    db.session.add(Rating(writing_id=writing.id, user_id=user.id, score=6))
    with pytest.raises(IntegrityError):
        db.session.commit()
    db.session.rollback()
