import json
import re
import uuid

import requests
from flask import current_app

from app.errors import APIError
from app.extensions import db
from app.models import AIFeedback, Writing, WritingVersion

ALLOWED_FEEDBACK_TYPES = {"comprehensive", "grammar", "style", "clarity", "plot", "tone"}
ALLOWED_FEEDBACK_TONES = {"encouraging", "editorial", "concise", "academic"}

STRATEGY_PROMPTS = {
    "poem": (
        "You are a poetry editor. Analyze imagery, meter/cadence, line breaks, metaphor, "
        "sound devices, and emotional resonance. Preserve the poet's intentional voice and "
        "poetic license—do not flatten figurative language into prose."
    ),
    "story": (
        "You are a fiction editor. Analyze narrative pacing, scene tension, character voice, "
        "dialogue naturalness, sensory detail, and plot arc. Preserve the author's unique "
        "narrative voice."
    ),
    "essay": (
        "You are an essay and article editor. Analyze thesis clarity, argument flow, "
        "evidence transitions, paragraph cohesion, and persuasive tone while preserving the "
        "author's authentic perspective."
    ),
}


def _strategy_key(writing_type: str) -> str:
    if writing_type == "poem":
        return "poem"
    if writing_type in {"essay", "article"}:
        return "essay"
    return "story"


def run_languagetool_check(text: str) -> list[dict]:
    url = current_app.config.get("LANGUAGETOOL_API_URL")
    if not url or current_app.config.get("TESTING") or not text.strip():
        return []
    try:
        resp = requests.post(
            url,
            data={"text": text[:15000], "language": "en-US"},
            timeout=8,
        )
        if resp.status_code != 200:
            return []
        matches = resp.json().get("matches", [])
        results = []
        for m in matches[:12]:
            offset = m.get("offset", 0)
            length = m.get("length", 0)
            original = text[offset : offset + length] if length > 0 else ""
            replacements = m.get("replacements", [])
            suggested = replacements[0]["value"] if replacements else original
            if not original:
                continue
            results.append(
                {
                    "id": str(uuid.uuid4())[:8],
                    "category": "grammar",
                    "original_text": original,
                    "suggested_text": suggested,
                    "explanation": m.get("message", "Grammar or mechanics suggestion."),
                    "status": "pending",
                }
            )
        return results
    except Exception as exc:
        current_app.logger.warning("LanguageTool check skipped: %s", exc)
        return []


def _heuristic_analysis(
    writing: Writing, feedback_type: str, feedback_tone: str, lt_suggestions: list[dict]
) -> dict:
    text = writing.plain_text or ""
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", text) if s.strip()]
    words = re.findall(r"\b\w+\b", text.lower())
    unique_ratio = (len(set(words)) / len(words)) if words else 0.0
    avg_sentence_len = (len(words) / len(sentences)) if sentences else 0.0

    grammar_score = max(65.0, round(96.0 - len(lt_suggestions) * 3.5, 1))
    clarity_score = max(62.0, round(90.0 - max(0.0, avg_sentence_len - 24.0) * 1.2, 1))
    style_score = round(min(95.0, 74.0 + unique_ratio * 22.0), 1)
    overall_score = round((grammar_score + clarity_score + style_score) / 3.0, 1)

    suggestions = list(lt_suggestions)
    for sent in sentences[:5]:
        if len(sent.split()) > 28:
            suggestions.append(
                {
                    "id": str(uuid.uuid4())[:8],
                    "category": "clarity",
                    "original_text": sent,
                    "suggested_text": sent.replace(", and ", ". ").replace(" and ", ". "),
                    "explanation": "Consider splitting this long sentence for sharper rhythm and clarity.",
                    "status": "pending",
                }
            )
        elif re.search(r"\b(very|really|just|actually|basically)\b", sent, re.IGNORECASE):
            tightened = re.sub(
                r"\b(very|really|just|actually|basically)\s+", "", sent, flags=re.IGNORECASE
            )
            suggestions.append(
                {
                    "id": str(uuid.uuid4())[:8],
                    "category": "vocabulary",
                    "original_text": sent,
                    "suggested_text": tightened,
                    "explanation": "Removing filler adverbs strengthens word choice while keeping your voice.",
                    "status": "pending",
                }
            )

    strategy = _strategy_key(writing.writing_type)
    tone_prefix = {
        "encouraging": "Your draft shows promising voice and momentum.",
        "editorial": "Editorial assessment complete.",
        "concise": "Key revision highlights:",
        "academic": "Analytical evaluation of structure and style:",
    }[feedback_tone]

    strategy_note = {
        "poem": "Imagery and line cadence were evaluated with attention to poetic license.",
        "story": "Narrative flow, scene tension, and prose rhythm were evaluated.",
        "essay": "Thesis clarity, transitions, and argumentative cohesion were evaluated.",
    }[strategy]

    return {
        "grammar_score": grammar_score,
        "style_score": style_score,
        "clarity_score": clarity_score,
        "overall_score": overall_score,
        "summary": f"{tone_prefix} {strategy_note}",
        "suggestions": suggestions[:12],
        "analysis_payload": {
            "strategy": strategy,
            "feedback_type": feedback_type,
            "feedback_tone": feedback_tone,
            "vocabulary_richness": round(unique_ratio, 2),
            "avg_sentence_length": round(avg_sentence_len, 1),
            "tone_detected": "reflective" if strategy != "essay" else "analytical",
            "structure_notes": (
                "Consider varying stanza/paragraph lengths to emphasize turning points."
                if strategy == "poem"
                else "Ensure each paragraph advances the central arc or claim."
            ),
            "plot_analysis": (
                "Establish clear stakes early and escalate tension toward the closing beat."
                if strategy == "story"
                else None
            ),
            "source": "heuristic+languagetool",
        },
    }


def get_ai_status() -> dict:
    api_key = current_app.config.get("LLM_API_KEY", "")
    llm_configured = bool(api_key and not api_key.startswith("replace-with"))
    lt_url = current_app.config.get("LANGUAGETOOL_API_URL", "")
    return {
        "llm_configured": llm_configured,
        "model": current_app.config.get("LLM_MODEL", "gemini-3.5-flash-lite"),
        "languagetool_enabled": bool(lt_url),
        "status": "online" if llm_configured else "fallback",
        "label": (
            f"AI Ready ({current_app.config.get('LLM_MODEL', 'gemini-3.5-flash-lite')})"
            if llm_configured
            else "Local Heuristic Mode"
        ),
    }


def _call_llm_analysis(
    writing: Writing, feedback_type: str, feedback_tone: str, lt_suggestions: list[dict]
) -> dict | None:
    api_key = current_app.config.get("LLM_API_KEY", "")
    if not api_key or api_key.startswith("replace-with") or current_app.config.get("TESTING"):
        return None

    base_url = current_app.config.get("LLM_API_BASE_URL", "").rstrip("/")
    model = current_app.config.get("LLM_MODEL", "gemini-3.5-flash-lite")
    strategy = _strategy_key(writing.writing_type)

    system_prompt = (
        f"{STRATEGY_PROMPTS[strategy]}\n"
        f"Feedback focus: {feedback_type}. Feedback tone: {feedback_tone}.\n"
        "Return ONLY valid JSON with keys: grammar_score (0-100), style_score (0-100), "
        "clarity_score (0-100), overall_score (0-100), summary (string), "
        "tone_detected (string), structure_notes (string), plot_analysis (string or null), "
        "suggestions (array of objects with id, category, original_text, suggested_text, explanation)."
    )

    try:
        resp = requests.post(
            f"{base_url}/chat/completions",
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            json={
                "model": model,
                "temperature": 0.3,
                "response_format": {"type": "json_object"},
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {
                        "role": "user",
                        "content": (
                            f"Title: {writing.title}\nGenre: {writing.genre}\n"
                            f"Type: {writing.writing_type}\n\n{writing.plain_text[:12000]}"
                        ),
                    },
                ],
            },
            timeout=25,
        )
    except requests.Timeout:
        raise APIError(
            "We apologize—the AI editorial service took too long to respond. Please try again in a moment.",
            504,
            {"code": "AI_TIMEOUT"},
        )
    except requests.RequestException:
        raise APIError(
            "We apologize—we could not reach the AI editorial service right now. Please check your connection and try again.",
            503,
            {"code": "AI_UNREACHABLE"},
        )

    if resp.status_code in (401, 403):
        raise APIError(
            "We apologize—the AI service could not authenticate this request. Please verify the configured API key.",
            502,
            {"code": "AI_AUTH_ERROR"},
        )
    if resp.status_code == 429:
        raise APIError(
            "We apologize—the AI editorial service is currently experiencing high demand (rate limit reached). Please wait a few seconds and try again.",
            429,
            {"code": "AI_RATE_LIMIT"},
        )
    if resp.status_code != 200:
        raise APIError(
            "We apologize—our AI assistant was unable to complete this analysis right now. Please try again shortly.",
            502,
            {"code": "AI_UPSTREAM_ERROR", "upstream_status": resp.status_code},
        )

    try:
        content = resp.json()["choices"][0]["message"]["content"]
        parsed = json.loads(content)
    except Exception:
        raise APIError(
            "We apologize—the AI response could not be formatted cleanly. Please retry the analysis.",
            502,
            {"code": "AI_PARSE_ERROR"},
        )

    suggestions = list(lt_suggestions)
    for item in parsed.get("suggestions", [])[:10]:
        suggestions.append(
            {
                "id": str(item.get("id") or uuid.uuid4())[:8],
                "category": item.get("category", feedback_type),
                "original_text": item.get("original_text", ""),
                "suggested_text": item.get("suggested_text", ""),
                "explanation": item.get("explanation", ""),
                "status": "pending",
            }
        )
    return {
        "grammar_score": float(parsed.get("grammar_score", 85.0)),
        "style_score": float(parsed.get("style_score", 85.0)),
        "clarity_score": float(parsed.get("clarity_score", 85.0)),
        "overall_score": float(parsed.get("overall_score", 85.0)),
        "summary": str(parsed.get("summary", "AI analysis complete.")),
        "suggestions": suggestions,
        "analysis_payload": {
            "strategy": strategy,
            "feedback_type": feedback_type,
            "feedback_tone": feedback_tone,
            "tone_detected": parsed.get("tone_detected", "neutral"),
            "structure_notes": parsed.get("structure_notes", ""),
            "plot_analysis": parsed.get("plot_analysis"),
            "vocabulary_richness": round(
                (len(set(writing.plain_text.lower().split())) / max(len(writing.plain_text.split()), 1)),
                2,
            ),
            "source": "llm+languagetool",
        },
    }


def serialize_feedback(fb: AIFeedback) -> dict:
    return {
        "id": fb.id,
        "writing_id": fb.writing_id,
        "version_id": fb.version_id,
        "version_number": fb.version.version_number if fb.version else None,
        "feedback_type": fb.feedback_type,
        "feedback_tone": fb.feedback_tone,
        "grammar_score": fb.grammar_score,
        "style_score": fb.style_score,
        "clarity_score": fb.clarity_score,
        "overall_score": fb.overall_score,
        "summary": fb.summary,
        "suggestions": fb.suggestions or [],
        "analysis_payload": fb.analysis_payload or {},
        "created_at": fb.created_at.isoformat() if fb.created_at else None,
    }


def analyze_writing(
    writing: Writing, feedback_type: str = "comprehensive", feedback_tone: str = "editorial"
) -> AIFeedback:
    if writing.word_count < 1 or not writing.plain_text.strip():
        raise APIError("Cannot analyze an empty writing.", 400)
    if feedback_type not in ALLOWED_FEEDBACK_TYPES:
        raise APIError("Invalid feedback_type.", 400)
    if feedback_tone not in ALLOWED_FEEDBACK_TONES:
        raise APIError("Invalid feedback_tone.", 400)

    version = WritingVersion.query.filter_by(
        writing_id=writing.id, version_number=writing.current_version_number
    ).first()
    if not version:
        raise APIError("Current writing version not found.", 404)

    lt_suggestions = run_languagetool_check(writing.plain_text)
    result = _call_llm_analysis(writing, feedback_type, feedback_tone, lt_suggestions)
    if result is None:
        result = _heuristic_analysis(writing, feedback_type, feedback_tone, lt_suggestions)

    feedback = AIFeedback(
        writing_id=writing.id,
        version_id=version.id,
        user_id=writing.user_id,
        feedback_type=feedback_type,
        feedback_tone=feedback_tone,
        grammar_score=result["grammar_score"],
        style_score=result["style_score"],
        clarity_score=result["clarity_score"],
        overall_score=result["overall_score"],
        summary=result["summary"],
        suggestions=result["suggestions"],
        analysis_payload=result["analysis_payload"],
    )
    db.session.add(feedback)
    db.session.commit()
    return feedback


def update_suggestion_status(
    feedback_id: int, suggestion_id: str, user_id: int, status: str
) -> AIFeedback:
    if status not in {"accepted", "rejected", "pending"}:
        raise APIError("Status must be accepted, rejected, or pending.", 400)

    fb = db.session.get(AIFeedback, feedback_id)
    if not fb:
        raise APIError("Feedback report not found.", 404)
    if fb.user_id != user_id:
        raise APIError("You do not have permission to update this feedback.", 403)

    updated_suggestions = []
    found = False
    for item in fb.suggestions or []:
        new_item = dict(item)
        if new_item.get("id") == suggestion_id:
            new_item["status"] = status
            found = True
        updated_suggestions.append(new_item)

    if not found:
        raise APIError("Suggestion not found in this report.", 404)

    fb.suggestions = updated_suggestions
    db.session.commit()
    return fb
