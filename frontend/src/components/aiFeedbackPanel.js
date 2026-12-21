import { apiClient } from "../api/client.js";
import { escapeHtml, showToast } from "../utils/html.js";

export function renderFeedbackPanelShell() {
  return `
    <div class="card">
      <div class="card-header d-flex justify-content-between align-items-start flex-wrap gap-2">
        <div>
          <div class="eyebrow mb-1">AI Writing Assistant</div>
          <h3 class="card-title font-serif" style="font-size:1.35rem;">Editorial Analysis</h3>
        </div>
        <span id="ai-status-badge" class="badge bg-secondary-lt" title="Checking AI Engine...">
          Checking AI...
        </span>
      </div>
      <div class="card-body">
        <div class="row g-2 mb-3">
          <div class="col-6">
            <label class="form-label small" for="ai-type">Feedback Type</label>
            <select class="form-select form-select-sm" id="ai-type">
              <option value="comprehensive">Comprehensive</option>
              <option value="grammar">Grammar</option>
              <option value="style">Writing Style</option>
              <option value="clarity">Clarity</option>
              <option value="plot">Plot &amp; Structure</option>
              <option value="tone">Tone</option>
            </select>
          </div>
          <div class="col-6">
            <label class="form-label small" for="ai-tone">Feedback Tone</label>
            <select class="form-select form-select-sm" id="ai-tone">
              <option value="editorial">Editorial</option>
              <option value="encouraging">Encouraging</option>
              <option value="concise">Concise</option>
              <option value="academic">Academic</option>
            </select>
          </div>
        </div>
        <button id="run-ai-btn" class="btn btn-primary w-100 btn-sm" type="button">
          Analyze Current Draft
        </button>
        <div id="ai-results-body" class="mt-3">
          <p class="text-muted small mb-0">
            Select feedback type and tone, then analyze your draft. Suggestions never overwrite your original writing automatically.
          </p>
        </div>
      </div>
    </div>
  `;
}

export async function loadAiStatusBadge() {
  const badge = document.getElementById("ai-status-badge");
  if (!badge) return;
  try {
    const data = await apiClient.get("/ai/status");
    if (data.status === "online") {
      badge.className = "badge bg-green-lt";
      badge.textContent = data.label || "AI Ready";
    } else {
      badge.className = "badge bg-yellow-lt";
      badge.textContent = data.label || "Local Mode";
    }
  } catch {
    badge.className = "badge bg-red-lt";
    badge.textContent = "AI Offline";
  }
}

export function renderFeedbackReport(fb, onUpdated) {
  const container = document.getElementById("ai-results-body");
  if (!container || !fb) return;

  const payload = fb.analysis_payload || {};
  const suggestions = fb.suggestions || [];

  const suggestionCards = suggestions
    .map(
      (s) => `
    <div class="border rounded p-2 mb-2" style="background:var(--bg-ivory);border-color:var(--border-hairline)!important;">
      <div class="d-flex justify-content-between align-items-center mb-1">
        <span class="badge bg-purple-lt">${escapeHtml(s.category)}</span>
        <span class="badge ${
          s.status === "accepted"
            ? "bg-green-lt"
            : s.status === "rejected"
            ? "bg-red-lt"
            : "bg-secondary-lt"
        }">${escapeHtml(s.status)}</span>
      </div>
      <div class="small mb-1"><strong class="text-danger">Original:</strong> ${escapeHtml(s.original_text)}</div>
      <div class="small mb-1"><strong class="text-success">Suggested:</strong> ${escapeHtml(s.suggested_text)}</div>
      <div class="text-muted small mb-2">${escapeHtml(s.explanation)}</div>
      <div class="d-flex gap-2">
        <button class="btn btn-outline-success btn-sm ai-decide-btn" data-fid="${fb.id}" data-sid="${escapeHtml(s.id)}" data-status="accepted" type="button">Accept</button>
        <button class="btn btn-outline-danger btn-sm ai-decide-btn" data-fid="${fb.id}" data-sid="${escapeHtml(s.id)}" data-status="rejected" type="button">Reject</button>
      </div>
    </div>
  `
    )
    .join("");

  container.innerHTML = `
    <div class="row g-2 text-center mb-3">
      <div class="col-3"><div class="p-2 rounded" style="background:var(--bg-ivory-alt);"><div class="small text-muted">Overall</div><strong>${fb.overall_score}</strong></div></div>
      <div class="col-3"><div class="p-2 rounded" style="background:var(--bg-ivory-alt);"><div class="small text-muted">Grammar</div><strong>${fb.grammar_score}</strong></div></div>
      <div class="col-3"><div class="p-2 rounded" style="background:var(--bg-ivory-alt);"><div class="small text-muted">Style</div><strong>${fb.style_score}</strong></div></div>
      <div class="col-3"><div class="p-2 rounded" style="background:var(--bg-ivory-alt);"><div class="small text-muted">Clarity</div><strong>${fb.clarity_score}</strong></div></div>
    </div>

    <p class="small mb-2">${escapeHtml(fb.summary)}</p>

    <div class="small text-muted mb-3">
      ${payload.tone_detected ? `<div><strong>Tone:</strong> ${escapeHtml(payload.tone_detected)}</div>` : ""}
      ${payload.vocabulary_richness !== undefined ? `<div><strong>Vocabulary Richness:</strong> ${payload.vocabulary_richness}</div>` : ""}
      ${payload.structure_notes ? `<div><strong>Structure:</strong> ${escapeHtml(payload.structure_notes)}</div>` : ""}
      ${payload.plot_analysis ? `<div><strong>Plot:</strong> ${escapeHtml(payload.plot_analysis)}</div>` : ""}
    </div>

    <div class="eyebrow mb-2">Suggestions (${suggestions.length})</div>
    ${suggestionCards || `<p class="text-muted small">No specific sentence edits flagged.</p>`}
  `;

  container.querySelectorAll(".ai-decide-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      try {
        const res = await apiClient.patch(
          `/ai/feedback/${btn.dataset.fid}/suggestions/${btn.dataset.sid}`,
          { status: btn.dataset.status }
        );
        renderFeedbackReport(res.feedback, onUpdated);
        showToast(`Suggestion ${btn.dataset.status}.`, "success");
        if (onUpdated) onUpdated(res.feedback);
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  });
}
