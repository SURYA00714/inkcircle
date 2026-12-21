import io
import os
import re
from html import unescape

from docx import Document
from flask import current_app

from app.errors import APIError
from app.extensions import db
from app.models import Writing, WritingVersion
from app.models.base import utcnow

ALLOWED_WRITING_TYPES = {"story", "poem", "essay", "article"}
TAG_RE = re.compile(r"<[^>]+>")


def strip_html(html_text: str) -> str:
    text = TAG_RE.sub(" ", html_text or "")
    text = unescape(text)
    return re.sub(r"\s+", " ", text).strip()


def compute_counts(content: str, plain_text: str | None = None) -> tuple[str, int, int]:
    clean_text = plain_text.strip() if plain_text is not None else strip_html(content)
    words = [w for w in clean_text.split() if w]
    return clean_text, len(words), len(clean_text)


def _persist_local_file_if_enabled(writing: Writing, version_number: int) -> None:
    if current_app.config.get("STORAGE_MODE") != "local":
        return
    base_dir = current_app.config.get("LOCAL_STORAGE_PATH")
    if not base_dir:
        return
    target_dir = os.path.join(current_app.instance_path, base_dir, f"user_{writing.user_id}")
    os.makedirs(target_dir, exist_ok=True)
    file_path = os.path.join(target_dir, f"writing_{writing.id}_v{version_number}.txt")
    with open(file_path, "w", encoding="utf-8") as f:
        f.write(f"Title: {writing.title}\nGenre: {writing.genre}\nType: {writing.writing_type}\n\n")
        f.write(writing.plain_text)


def serialize_writing(writing: Writing, include_content: bool = True) -> dict:
    data = {
        "id": writing.id,
        "user_id": writing.user_id,
        "author_name": writing.author.name if writing.author else None,
        "title": writing.title,
        "genre": writing.genre,
        "writing_type": writing.writing_type,
        "summary": writing.summary,
        "word_count": writing.word_count,
        "char_count": writing.char_count,
        "status": writing.status,
        "current_version_number": writing.current_version_number,
        "published_at": writing.published_at.isoformat() if writing.published_at else None,
        "created_at": writing.created_at.isoformat() if writing.created_at else None,
        "updated_at": writing.updated_at.isoformat() if writing.updated_at else None,
    }
    if include_content:
        data["content"] = writing.content
        data["plain_text"] = writing.plain_text
    return data


def serialize_version(version: WritingVersion) -> dict:
    return {
        "id": version.id,
        "writing_id": version.writing_id,
        "version_number": version.version_number,
        "title": version.title,
        "content": version.content,
        "plain_text": version.plain_text,
        "word_count": version.word_count,
        "char_count": version.char_count,
        "change_note": version.change_note,
        "created_at": version.created_at.isoformat() if version.created_at else None,
    }


def create_writing(user_id: int, payload: dict) -> Writing:
    title = (payload.get("title") or "").strip()
    genre = (payload.get("genre") or "General").strip()[:80]
    writing_type = (payload.get("writing_type") or "story").strip().lower()
    content = payload.get("content") or ""
    summary = (payload.get("summary") or "").strip()[:500]
    change_note = (payload.get("change_note") or "Initial draft").strip()[:255]

    if not title:
        raise APIError("Title is required.", 400)
    if writing_type not in ALLOWED_WRITING_TYPES:
        raise APIError(
            f"writing_type must be one of: {', '.join(sorted(ALLOWED_WRITING_TYPES))}.",
            400,
        )

    plain_text, word_count, char_count = compute_counts(content, payload.get("plain_text"))

    writing = Writing(
        user_id=user_id,
        title=title[:255],
        genre=genre or "General",
        writing_type=writing_type,
        summary=summary,
        content=content,
        plain_text=plain_text,
        word_count=word_count,
        char_count=char_count,
        status="draft",
        current_version_number=1,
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
        change_note=change_note,
    )
    db.session.add(version)
    db.session.commit()

    _persist_local_file_if_enabled(writing, 1)
    return writing


def get_owned_writing(writing_id: int, user_id: int) -> Writing:
    writing = db.session.get(Writing, writing_id)
    if not writing:
        raise APIError("Writing not found.", 404)
    if writing.user_id != user_id:
        raise APIError("You do not have permission to access this writing.", 403)
    return writing


def update_writing(
    writing: Writing, payload: dict, create_version: bool = True
) -> Writing:
    if "title" in payload:
        title = (payload["title"] or "").strip()
        if not title:
            raise APIError("Title cannot be empty.", 400)
        writing.title = title[:255]

    if "genre" in payload:
        writing.genre = (payload["genre"] or "General").strip()[:80] or "General"

    if "writing_type" in payload:
        wt = (payload["writing_type"] or "").strip().lower()
        if wt not in ALLOWED_WRITING_TYPES:
            raise APIError("Invalid writing_type.", 400)
        writing.writing_type = wt

    if "summary" in payload:
        writing.summary = (payload["summary"] or "").strip()[:500]

    if "content" in payload or "plain_text" in payload:
        content = payload.get("content", writing.content)
        plain_text, word_count, char_count = compute_counts(
            content, payload.get("plain_text")
        )
        writing.content = content
        writing.plain_text = plain_text
        writing.word_count = word_count
        writing.char_count = char_count

    if create_version:
        next_num = writing.current_version_number + 1
        writing.current_version_number = next_num
        version = WritingVersion(
            writing_id=writing.id,
            version_number=next_num,
            title=writing.title,
            content=writing.content,
            plain_text=writing.plain_text,
            word_count=writing.word_count,
            char_count=writing.char_count,
            change_note=(payload.get("change_note") or f"Revision v{next_num}").strip()[:255],
        )
        db.session.add(version)
        db.session.commit()
        _persist_local_file_if_enabled(writing, next_num)
    else:
        db.session.commit()

    return writing


def restore_writing_version(writing: Writing, version_id: int) -> Writing:
    version = WritingVersion.query.filter_by(id=version_id, writing_id=writing.id).first()
    if not version:
        raise APIError("Writing version not found.", 404)

    return update_writing(
        writing,
        {
            "title": version.title,
            "content": version.content,
            "plain_text": version.plain_text,
            "change_note": f"Restored from v{version.version_number}",
        },
        create_version=True,
    )


def set_publish_status(writing: Writing, publish: bool) -> Writing:
    if publish:
        if writing.word_count < 1:
            raise APIError("Cannot publish an empty writing.", 400)
        writing.status = "published"
        if not writing.published_at:
            writing.published_at = utcnow()
    else:
        writing.status = "draft"
    db.session.commit()
    return writing


def extract_uploaded_document(file_storage) -> dict:
    if not file_storage or not file_storage.filename:
        raise APIError("No file provided.", 400)

    filename = file_storage.filename.lower()
    raw_bytes = file_storage.read()
    if not raw_bytes:
        raise APIError("Uploaded file is empty.", 400)
    if len(raw_bytes) > 5 * 1024 * 1024:
        raise APIError("File size exceeds 5 MB limit.", 400)

    if filename.endswith(".txt"):
        try:
            text = raw_bytes.decode("utf-8")
        except UnicodeDecodeError:
            text = raw_bytes.decode("latin-1", errors="replace")
        paragraphs = [p.strip() for p in text.splitlines() if p.strip()]
    elif filename.endswith(".docx"):
        try:
            doc = Document(io.BytesIO(raw_bytes))
            paragraphs = [p.text.strip() for p in doc.paragraphs if p.text.strip()]
        except Exception:
            raise APIError("Unable to parse DOCX file. Ensure it is a valid .docx document.", 400)
    else:
        raise APIError("Unsupported file format. Only .txt and .docx files are allowed.", 400)

    plain_text = "\n\n".join(paragraphs)
    html_content = "".join(f"<p>{p}</p>" for p in paragraphs)
    title_guess = os.path.splitext(file_storage.filename)[0].replace("_", " ").replace("-", " ").strip()
    return {
        "suggested_title": title_guess[:255] or "Imported Draft",
        "content": html_content,
        "plain_text": plain_text,
        "word_count": len(plain_text.split()),
        "char_count": len(plain_text),
    }
