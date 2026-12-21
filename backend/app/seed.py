from datetime import date, timedelta

from app.extensions import db
from app.models import (
    AIFeedback,
    Comment,
    Like,
    Rating,
    User,
    Writing,
    WritingGoal,
    WritingVersion,
)
from app.models.base import utcnow
from app.services.writing_service import compute_counts

SAMPLE_WORKS = [
    {
        "title": "The Cartographer of Quiet Harbors",
        "genre": "Literary Fiction",
        "writing_type": "story",
        "status": "published",
        "content": (
            "<p>Every autumn, when the salt fog rolled past the breakwater, Elena unrolled her linen charts "
            "across the oak table. She did not map coastlines that existed on admiralty ledgers; she mapped "
            "the silences between lighthouse bells.</p>"
            "<p>On Tuesday evening, a stranger stepped into her lantern-lit workshop carrying a brass compass "
            "whose needle pointed steadily toward the floorboards.</p>"
        ),
    },
    {
        "title": "Silver Threads Upon the Tide",
        "genre": "Poetry",
        "writing_type": "poem",
        "status": "published",
        "content": (
            "<p>Silver threads upon the tide,<br/>"
            "Where patient lanterns learn to bide,<br/>"
            "A quiet ink, a turning page,<br/>"
            "A whispered truce with wind and age.</p>"
        ),
    },
    {
        "title": "Why First Drafts Deserve Patience",
        "genre": "Personal Essay",
        "writing_type": "essay",
        "status": "published",
        "content": (
            "<p>Most writers abandon promising manuscripts not from a lack of imagination, but from expecting "
            "their first draft to read like a finished edition. Revision is not a correction of failure; it is "
            "the craft of listening closely to what the opening paragraph was trying to say.</p>"
        ),
    },
    {
        "title": "Signal From Kepler Station",
        "genre": "Sci-Fi",
        "writing_type": "story",
        "status": "published",
        "content": (
            "<p>At 03:14 ship time, the telemetry array logged a harmonic pulse that did not match any "
            "beacon in the outer belt. Commander Rao leaned over the console, watching the waveform settle "
            "into a rhythm unmistakably like breathing.</p>"
        ),
    },
    {
        "title": "Notes on Urban Sketching",
        "genre": "Drama",
        "writing_type": "article",
        "status": "draft",
        "content": (
            "<p>Carrying a pocket notebook through a crowded station teaches you to notice posture, "
            "overheard fragments, and the fleeting geometry of afternoon light.</p>"
        ),
    },
]


def seed_demo_data() -> dict:
    writer = User.query.filter_by(email="writer@inkcircle.dev").first()
    if not writer:
        writer = User(
            name="Elena Vance (Demo Writer)",
            email="writer@inkcircle.dev",
            role="writer",
            bio="Writing literary fiction, lyric poetry, and essays on craft.",
            preferred_genres=["Literary Fiction", "Poetry", "Personal Essay"],
        )
        writer.set_password("DemoWriter123!")
        db.session.add(writer)
        db.session.flush()

    admin = User.query.filter_by(email="admin@inkcircle.dev").first()
    if not admin:
        admin = User(
            name="Julian Mercer (Demo Admin)",
            email="admin@inkcircle.dev",
            role="admin",
            bio="InkCircle Managing Editor & Community Moderator.",
            preferred_genres=["Literary Fiction", "Sci-Fi"],
        )
        admin.set_password("DemoAdmin123!")
        db.session.add(admin)
        db.session.flush()

    if Writing.query.count() == 0:
        for idx, item in enumerate(SAMPLE_WORKS):
            plain, wc, cc = compute_counts(item["content"])
            w = Writing(
                user_id=writer.id if idx % 2 == 0 else admin.id,
                title=item["title"],
                genre=item["genre"],
                writing_type=item["writing_type"],
                content=item["content"],
                plain_text=plain,
                word_count=wc,
                char_count=cc,
                status=item["status"],
                current_version_number=1,
                published_at=utcnow() if item["status"] == "published" else None,
            )
            db.session.add(w)
            db.session.flush()

            ver = WritingVersion(
                writing_id=w.id,
                version_number=1,
                title=w.title,
                content=w.content,
                plain_text=w.plain_text,
                word_count=w.word_count,
                char_count=w.char_count,
                change_note="Initial seeded manuscript",
            )
            db.session.add(ver)
            db.session.flush()

            if idx == 0:
                fb = AIFeedback(
                    writing_id=w.id,
                    version_id=ver.id,
                    user_id=w.user_id,
                    feedback_type="comprehensive",
                    feedback_tone="editorial",
                    grammar_score=94.0,
                    style_score=91.0,
                    clarity_score=92.0,
                    overall_score=92.3,
                    summary="Evocative opening image with strong sensory grounding.",
                    suggestions=[
                        {
                            "id": "seed1",
                            "category": "style",
                            "original_text": "stepped into her lantern-lit workshop",
                            "suggested_text": "crossed the threshold of her lantern-lit workshop",
                            "explanation": "Heightens the sense of arrival and mystery.",
                            "status": "pending",
                        }
                    ],
                    analysis_payload={
                        "strategy": "story",
                        "tone_detected": "atmospheric",
                        "structure_notes": "Strong two-beat opening hook.",
                    },
                )
                db.session.add(fb)
                db.session.add(
                    Comment(
                        writing_id=w.id,
                        user_id=admin.id,
                        body="The opening metaphor of mapping silences is memorable.",
                        is_constructive_feedback=True,
                    )
                )
                db.session.add(Rating(writing_id=w.id, user_id=admin.id, score=5))
                db.session.add(Like(writing_id=w.id, user_id=admin.id))

        db.session.add(
            WritingGoal(
                user_id=writer.id,
                title="Weekly 2,000 Words",
                target_words=2000,
                target_writings=2,
                period="weekly",
                start_date=date.today(),
                end_date=date.today() + timedelta(days=7),
            )
        )

    db.session.commit()
    return {"writer": writer, "admin": admin}
