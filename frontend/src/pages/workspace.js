import { Editor } from "@tiptap/core";
import CharacterCount from "@tiptap/extension-character-count";
import Placeholder from "@tiptap/extension-placeholder";
import StarterKit from "@tiptap/starter-kit";
import Chart from "chart.js/auto";
import { apiClient } from "../api/client.js";
import { getUser, setUser } from "../store/auth.js";
import { escapeHtml, showToast } from "../utils/html.js";

export async function renderDashboard(container, navigate) {
  const user = getUser();
  if (!user) {
    navigate("/login");
    return;
  }

  container.innerHTML = `
    <section class="container section-pad">
      <div style="display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:1rem;margin-bottom:2rem;">
        <div>
          <div class="eyebrow">Writer Studio</div>
          <h1 style="font-size:2.4rem;margin-bottom:0.25rem;">Welcome back, ${escapeHtml(user.name)}</h1>
          <p style="color:var(--ink-muted);margin:0;">Manage drafts, import manuscripts, and publish to the community.</p>
        </div>
        <div style="display:flex;gap:0.65rem;flex-wrap:wrap;">
          <a href="/editor" data-route="/editor" class="btn btn-primary">+ New Writing</a>
          <a href="/analytics" data-route="/analytics" class="btn btn-outline">Progress Analytics</a>
        </div>
      </div>

      <div class="surface-card" style="margin-bottom:2rem;">
        <h3 style="margin-bottom:0.75rem;">Import Manuscript (.txt or .docx)</h3>
        <form id="import-form" style="display:flex;gap:0.75rem;flex-wrap:wrap;align-items:end;">
          <div style="flex:2;min-width:210px;">
            <label class="form-label" for="import-file">Document File</label>
            <input class="form-control" id="import-file" type="file" accept=".txt,.docx" required />
          </div>
          <div style="flex:1;min-width:140px;">
            <label class="form-label" for="import-type">Form</label>
            <select class="form-control" id="import-type">
              <option value="story">Story</option>
              <option value="poem">Poem</option>
              <option value="essay">Essay</option>
              <option value="article">Article</option>
            </select>
          </div>
          <div style="flex:1;min-width:150px;">
            <label class="form-label" for="import-genre">Genre</label>
            <input class="form-control" id="import-genre" value="Literary Fiction" />
          </div>
          <button class="btn btn-outline" type="submit">Import &amp; Open</button>
        </form>
      </div>

      <div style="display:flex;gap:0.5rem;margin-bottom:1.25rem;">
        <button class="btn btn-primary btn-sm dash-tab" data-status="">All Works</button>
        <button class="btn btn-outline btn-sm dash-tab" data-status="draft">Saved Drafts</button>
        <button class="btn btn-outline btn-sm dash-tab" data-status="published">Published</button>
        <button class="btn btn-outline btn-sm dash-tab" data-status="bookmarks">Bookmarks</button>
      </div>

      <div id="dash-writings-grid" class="grid-3">
        <div class="empty-state">Loading your writings...</div>
      </div>
    </section>
  `;

  async function loadList(filterStatus = "") {
    const grid = document.getElementById("dash-writings-grid");
    try {
      const endpoint =
        filterStatus === "bookmarks"
          ? "/community/bookmarks"
          : `/writings${filterStatus ? `?status=${filterStatus}` : ""}`;
      const data = await apiClient.get(endpoint);
      const items = data.items || [];
      if (!items.length) {
        grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">No writings found in this view.</div>`;
        return;
      }

      grid.innerHTML = items
        .map((w) => {
          const isBookmarkView = filterStatus === "bookmarks";
          const targetRoute = isBookmarkView ? `/story/${w.id}` : `/editor/${w.id}`;
          return `
          <article class="surface-card" style="display:flex;flex-direction:column;justify-content:space-between;">
            <div>
              <div style="display:flex;justify-content:space-between;gap:0.5rem;margin-bottom:0.5rem;">
                <span class="badge">${escapeHtml(w.writing_type)}</span>
                <span class="badge ${w.status === "published" ? "badge-success" : "badge-warning"}">${escapeHtml(w.status)}</span>
              </div>
              <h3 style="font-size:1.35rem;margin-bottom:0.3rem;">${escapeHtml(w.title)}</h3>
              <p style="font-size:0.85rem;color:var(--ink-muted);margin-bottom:0.9rem;">
                ${escapeHtml(w.genre)} &middot; ${w.word_count} words &middot; v${w.current_version_number}
              </p>
            </div>
            <div style="display:flex;gap:0.5rem;flex-wrap:wrap;border-top:1px solid var(--border-hairline);padding-top:0.75rem;">
              <a href="${targetRoute}" data-route="${targetRoute}" class="btn btn-primary btn-sm">${isBookmarkView ? "Read" : "Open Editor"}</a>
              ${
                !isBookmarkView
                  ? `<button class="btn btn-outline btn-sm delete-writing-btn" data-id="${w.id}" type="button">Delete</button>`
                  : ""
              }
            </div>
          </article>
        `;
        })
        .join("");

      grid.querySelectorAll(".delete-writing-btn").forEach((btn) => {
        btn.addEventListener("click", async () => {
          if (!window.confirm("Delete this writing and all its versions?")) return;
          await apiClient.delete(`/writings/${btn.dataset.id}`);
          showToast("Writing deleted.", "success");
          loadList(filterStatus);
        });
      });
    } catch (err) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">${escapeHtml(err.message)}</div>`;
    }
  }

  document.querySelectorAll(".dash-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".dash-tab").forEach((t) => {
        t.classList.remove("btn-primary");
        t.classList.add("btn-outline");
      });
      tab.classList.remove("btn-outline");
      tab.classList.add("btn-primary");
      loadList(tab.dataset.status);
    });
  });

  document.getElementById("import-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fileInput = document.getElementById("import-file");
    if (!fileInput.files.length) return;
    const fd = new FormData();
    fd.append("file", fileInput.files[0]);
    fd.append("writing_type", document.getElementById("import-type").value);
    fd.append("genre", document.getElementById("import-genre").value.trim() || "General");
    fd.append("create_draft", "true");
    try {
      const res = await apiClient.post("/writings/import", fd);
      showToast("Manuscript imported!", "success");
      navigate(`/editor/${res.writing.id}`);
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  await loadList("");
}

export async function renderEditor(container, writingId, navigate) {
  const user = getUser();
  if (!user) {
    navigate("/login");
    return () => {};
  }

  let currentWriting = null;
  if (writingId) {
    try {
      const res = await apiClient.get(`/writings/${writingId}`);
      currentWriting = res.writing;
    } catch (err) {
      showToast(err.message, "error");
      navigate("/dashboard");
      return () => {};
    }
  }

  container.innerHTML = `
    <section class="container section-pad">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.75rem;margin-bottom:1.25rem;">
        <div>
          <a href="/dashboard" data-route="/dashboard" style="font-size:0.86rem;color:var(--ink-muted);">&larr; Back to Studio</a>
          <h1 style="font-size:2rem;margin:0.2rem 0 0;">${currentWriting ? "Edit Manuscript" : "New Manuscript"}</h1>
        </div>
        <div style="display:flex;gap:0.55rem;flex-wrap:wrap;align-items:center;">
          <span id="autosave-status" style="font-size:0.82rem;color:var(--ink-subtle);">Ready</span>
          <button id="save-version-btn" class="btn btn-primary btn-sm" type="button">Save Version</button>
          <button id="preview-toggle-btn" class="btn btn-outline btn-sm" type="button">Preview</button>
          ${
            currentWriting
              ? `<button id="publish-toggle-btn" class="btn btn-outline btn-sm" type="button">${
                  currentWriting.status === "published" ? "Unpublish" : "Publish"
                }</button>`
              : ""
          }
        </div>
      </div>

      <div class="grid-2" style="grid-template-columns:1.35fr 0.85fr;align-items:start;">
        <div class="surface-card">
          <div class="grid-3" style="margin-bottom:1rem;">
            <div style="grid-column:span 2;">
              <label class="form-label" for="w-title">Title</label>
              <input class="form-control" id="w-title" value="${escapeHtml(currentWriting?.title || "")}" placeholder="Untitled Draft" />
            </div>
            <div>
              <label class="form-label" for="w-type">Form</label>
              <select class="form-control" id="w-type">
                ${["story", "poem", "essay", "article"]
                  .map(
                    (t) =>
                      `<option value="${t}" ${currentWriting?.writing_type === t ? "selected" : ""}>${t.charAt(0).toUpperCase() + t.slice(1)}</option>`
                  )
                  .join("")}
              </select>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label" for="w-genre">Genre</label>
            <input class="form-control" id="w-genre" value="${escapeHtml(currentWriting?.genre || "Literary Fiction")}" />
          </div>

          <div id="editor-container">
            <div class="editor-toolbar">
              <button class="btn btn-outline btn-sm" data-cmd="bold" type="button"><strong>B</strong></button>
              <button class="btn btn-outline btn-sm" data-cmd="italic" type="button"><em>I</em></button>
              <button class="btn btn-outline btn-sm" data-cmd="h2" type="button">H2</button>
              <button class="btn btn-outline btn-sm" data-cmd="blockquote" type="button">Quote</button>
              <button class="btn btn-outline btn-sm" data-cmd="bulletList" type="button">List</button>
            </div>
            <div id="tiptap-editor" class="editor-surface"></div>
          </div>

          <div id="preview-container" class="surface-card font-serif" style="display:none;font-size:1.22rem;line-height:1.8;min-height:360px;"></div>

          <div style="display:flex;justify-content:space-between;margin-top:0.75rem;font-size:0.84rem;color:var(--ink-muted);">
            <span id="word-char-count">0 words &middot; 0 characters</span>
            <span>Version: <strong id="version-badge">v${currentWriting?.current_version_number || 1}</strong></span>
          </div>
        </div>

        <aside style="display:flex;flex-direction:column;gap:1.25rem;">
          <div class="surface-card">
            <div class="eyebrow">AI Writing Assistant</div>
            <h3 style="margin-bottom:0.85rem;">Editorial Analysis</h3>
            <div class="grid-2" style="gap:0.65rem;margin-bottom:0.85rem;">
              <div>
                <label class="form-label" for="ai-type">Focus</label>
                <select class="form-control" id="ai-type">
                  <option value="comprehensive">Comprehensive</option>
                  <option value="grammar">Grammar</option>
                  <option value="style">Style</option>
                  <option value="clarity">Clarity</option>
                  <option value="plot">Plot / Structure</option>
                  <option value="tone">Tone</option>
                </select>
              </div>
              <div>
                <label class="form-label" for="ai-tone">Feedback Tone</label>
                <select class="form-control" id="ai-tone">
                  <option value="editorial">Editorial</option>
                  <option value="encouraging">Encouraging</option>
                  <option value="concise">Concise</option>
                  <option value="academic">Academic</option>
                </select>
              </div>
            </div>
            <button id="run-ai-btn" class="btn btn-primary" style="width:100%;" type="button">Analyze Current Draft</button>
            <div id="ai-results-panel" style="margin-top:1rem;">
              <p style="color:var(--ink-muted);font-size:0.88rem;margin:0;">
                Run analysis to receive grammar, clarity, style, and genre-specific suggestions.
                Your original text is never overwritten automatically.
              </p>
            </div>
          </div>

          <div class="surface-card">
            <div class="eyebrow">History</div>
            <h3 style="margin-bottom:0.75rem;">Saved Versions</h3>
            <div id="versions-list" style="font-size:0.88rem;color:var(--ink-muted);">
              Save your draft to view version history.
            </div>
          </div>
        </aside>
      </div>
    </section>
  `;

  const editor = new Editor({
    element: document.getElementById("tiptap-editor"),
    extensions: [
      StarterKit,
      CharacterCount,
      Placeholder.configure({ placeholder: "Begin your story, poem, or essay..." }),
    ],
    content: currentWriting?.content || "<p></p>",
  });

  function updateCounters() {
    const text = editor.getText().trim();
    const words = text ? text.split(/\s+/).filter(Boolean).length : 0;
    const chars = text.length;
    const el = document.getElementById("word-char-count");
    if (el) el.textContent = `${words} words · ${chars} characters`;
  }
  updateCounters();

  document.querySelectorAll(".editor-toolbar button").forEach((btn) => {
    btn.addEventListener("click", () => {
      const cmd = btn.dataset.cmd;
      const chain = editor.chain().focus();
      if (cmd === "bold") chain.toggleBold().run();
      if (cmd === "italic") chain.toggleItalic().run();
      if (cmd === "h2") chain.toggleHeading({ level: 2 }).run();
      if (cmd === "blockquote") chain.toggleBlockquote().run();
      if (cmd === "bulletList") chain.toggleBulletList().run();
    });
  });

  let autosaveTimer = null;
  editor.on("update", () => {
    updateCounters();
    if (!currentWriting) return;
    const statusEl = document.getElementById("autosave-status");
    if (statusEl) statusEl.textContent = "Unsaved changes...";
    clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(async () => {
      try {
        await apiClient.patch(`/writings/${currentWriting.id}/autosave`, {
          title: document.getElementById("w-title").value.trim() || "Untitled Draft",
          genre: document.getElementById("w-genre").value.trim() || "General",
          writing_type: document.getElementById("w-type").value,
          content: editor.getHTML(),
          plain_text: editor.getText(),
        });
        if (statusEl) statusEl.textContent = "Autosaved";
      } catch {
        if (statusEl) statusEl.textContent = "Autosave failed";
      }
    }, 1500);
  });

  async function saveExplicitVersion() {
    const payload = {
      title: document.getElementById("w-title").value.trim() || "Untitled Draft",
      genre: document.getElementById("w-genre").value.trim() || "General",
      writing_type: document.getElementById("w-type").value,
      content: editor.getHTML(),
      plain_text: editor.getText(),
    };
    if (!currentWriting) {
      const res = await apiClient.post("/writings", payload);
      currentWriting = res.writing;
      showToast("Draft created!", "success");
      navigate(`/editor/${currentWriting.id}`);
      return currentWriting;
    }
    const res = await apiClient.put(`/writings/${currentWriting.id}`, payload);
    currentWriting = res.writing;
    document.getElementById("version-badge").textContent = `v${currentWriting.current_version_number}`;
    document.getElementById("autosave-status").textContent = "Saved";
    showToast(`Saved version v${currentWriting.current_version_number}.`, "success");
    await loadVersions();
    return currentWriting;
  }

  document.getElementById("save-version-btn").addEventListener("click", async () => {
    try {
      await saveExplicitVersion();
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  let previewMode = false;
  document.getElementById("preview-toggle-btn").addEventListener("click", () => {
    previewMode = !previewMode;
    const ed = document.getElementById("editor-container");
    const pv = document.getElementById("preview-container");
    if (previewMode) {
      pv.innerHTML = editor.getHTML();
      ed.style.display = "none";
      pv.style.display = "block";
    } else {
      ed.style.display = "block";
      pv.style.display = "none";
    }
  });

  const pubBtn = document.getElementById("publish-toggle-btn");
  if (pubBtn && currentWriting) {
    pubBtn.addEventListener("click", async () => {
      try {
        const endpoint =
          currentWriting.status === "published"
            ? `/writings/${currentWriting.id}/unpublish`
            : `/writings/${currentWriting.id}/publish`;
        const res = await apiClient.post(endpoint, {});
        currentWriting = res.writing;
        pubBtn.textContent = currentWriting.status === "published" ? "Unpublish" : "Publish";
        showToast(
          currentWriting.status === "published" ? "Published to community!" : "Moved back to drafts.",
          "success"
        );
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  }

  async function loadVersions() {
    if (!currentWriting) return;
    const listEl = document.getElementById("versions-list");
    const res = await apiClient.get(`/writings/${currentWriting.id}/versions`);
    listEl.innerHTML = res.versions
      .map(
        (v) => `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:0.45rem 0;border-bottom:1px solid var(--border-hairline);">
        <div>
          <strong>v${v.version_number}</strong> &middot; ${v.word_count} words
          <div style="font-size:0.78rem;color:var(--ink-subtle);">${escapeHtml(v.change_note)}</div>
        </div>
        <button class="btn btn-outline btn-sm restore-ver-btn" data-vid="${v.id}" type="button">Restore</button>
      </div>
    `
      )
      .join("");

    listEl.querySelectorAll(".restore-ver-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const r = await apiClient.post(
          `/writings/${currentWriting.id}/versions/${btn.dataset.vid}/restore`,
          {}
        );
        currentWriting = r.writing;
        editor.commands.setContent(currentWriting.content);
        document.getElementById("version-badge").textContent = `v${currentWriting.current_version_number}`;
        showToast("Version restored.", "success");
        loadVersions();
      });
    });
  }

  function renderFeedbackReport(fb) {
    const panel = document.getElementById("ai-results-panel");
    const suggestionsHtml = (fb.suggestions || [])
      .map(
        (s) => `
      <div style="border:1px solid var(--border-hairline);border-radius:var(--radius-sm);padding:0.75rem;margin-top:0.65rem;background:var(--bg-paper);">
        <div style="display:flex;justify-content:space-between;margin-bottom:0.35rem;">
          <span class="badge">${escapeHtml(s.category)}</span>
          <span style="font-size:0.78rem;color:var(--ink-muted);text-transform:uppercase;">${escapeHtml(s.status)}</span>
        </div>
        <div style="font-size:0.84rem;margin-bottom:0.3rem;">
          <strong style="color:var(--status-danger);">Original:</strong> ${escapeHtml(s.original_text)}
        </div>
        <div style="font-size:0.84rem;margin-bottom:0.35rem;">
          <strong style="color:var(--status-success);">Suggested:</strong> ${escapeHtml(s.suggested_text)}
        </div>
        <p style="font-size:0.8rem;color:var(--ink-muted);margin:0 0 0.5rem;">${escapeHtml(s.explanation)}</p>
        <div style="display:flex;gap:0.4rem;">
          <button class="btn btn-outline btn-sm ai-decide-btn" data-fid="${fb.id}" data-sid="${escapeHtml(s.id)}" data-status="accepted" type="button">Accept</button>
          <button class="btn btn-outline btn-sm ai-decide-btn" data-fid="${fb.id}" data-sid="${escapeHtml(s.id)}" data-status="rejected" type="button">Reject</button>
        </div>
      </div>
    `
      )
      .join("");

    panel.innerHTML = `
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:0.4rem;text-align:center;margin-bottom:0.75rem;">
        <div style="background:var(--bg-paper-alt);padding:0.4rem;border-radius:6px;"><div style="font-size:0.7rem;">Grammar</div><strong>${fb.grammar_score}</strong></div>
        <div style="background:var(--bg-paper-alt);padding:0.4rem;border-radius:6px;"><div style="font-size:0.7rem;">Style</div><strong>${fb.style_score}</strong></div>
        <div style="background:var(--bg-paper-alt);padding:0.4rem;border-radius:6px;"><div style="font-size:0.7rem;">Clarity</div><strong>${fb.clarity_score}</strong></div>
        <div style="background:var(--accent-purple-soft);padding:0.4rem;border-radius:6px;"><div style="font-size:0.7rem;">Overall</div><strong>${fb.overall_score}</strong></div>
      </div>
      <p style="font-size:0.88rem;margin-bottom:0.5rem;">${escapeHtml(fb.summary)}</p>
      ${suggestionsHtml || `<p style="font-size:0.84rem;color:var(--ink-muted);">No specific sentence edits flagged.</p>`}
    `;

    panel.querySelectorAll(".ai-decide-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const res = await apiClient.patch(
          `/ai/feedback/${btn.dataset.fid}/suggestions/${btn.dataset.sid}`,
          { status: btn.dataset.status }
        );
        renderFeedbackReport(res.feedback);
        showToast(`Suggestion marked ${btn.dataset.status}.`, "success");
      });
    });
  }

  document.getElementById("run-ai-btn").addEventListener("click", async () => {
    try {
      if (!currentWriting) {
        await saveExplicitVersion();
      } else {
        await apiClient.patch(`/writings/${currentWriting.id}/autosave`, {
          content: editor.getHTML(),
          plain_text: editor.getText(),
        });
      }
      const btn = document.getElementById("run-ai-btn");
      btn.disabled = true;
      btn.textContent = "Analyzing...";
      const res = await apiClient.post(`/ai/analyze/${currentWriting.id}`, {
        feedback_type: document.getElementById("ai-type").value,
        feedback_tone: document.getElementById("ai-tone").value,
      });
      renderFeedbackReport(res.feedback);
      btn.disabled = false;
      btn.textContent = "Analyze Current Draft";
    } catch (err) {
      showToast(err.message, "error");
      const btn = document.getElementById("run-ai-btn");
      if (btn) {
        btn.disabled = false;
        btn.textContent = "Analyze Current Draft";
      }
    }
  });

  if (currentWriting) {
    await loadVersions();
    try {
      const hist = await apiClient.get(`/ai/history/${currentWriting.id}`);
      if (hist.reports?.length) renderFeedbackReport(hist.reports[0]);
    } catch {
      // ignore if none
    }
  }

  return () => {
    clearTimeout(autosaveTimer);
    editor.destroy();
  };
}

export async function renderAnalytics(container, navigate) {
  const user = getUser();
  if (!user) {
    navigate("/login");
    return () => {};
  }

  container.innerHTML = `<div class="container section-pad"><div class="empty-state">Loading progress analytics...</div></div>`;
  const [{ summary, score_trends, writing_activity }, { goals }] = await Promise.all([
    apiClient.get("/analytics/progress"),
    apiClient.get("/analytics/goals"),
  ]);

  container.innerHTML = `
    <section class="container section-pad">
      <div class="eyebrow">Growth &amp; Craft</div>
      <h1 style="font-size:2.4rem;margin-bottom:1.5rem;">Writing Progress &amp; Goals</h1>

      <div class="grid-4" style="margin-bottom:2rem;">
        <div class="surface-card"><div style="font-size:0.82rem;color:var(--ink-muted);">Total Writings</div><div style="font-size:2rem;font-family:var(--font-serif);font-weight:700;">${summary.total_writings}</div></div>
        <div class="surface-card"><div style="font-size:0.82rem;color:var(--ink-muted);">Published Works</div><div style="font-size:2rem;font-family:var(--font-serif);font-weight:700;">${summary.total_published}</div></div>
        <div class="surface-card"><div style="font-size:0.82rem;color:var(--ink-muted);">Total Words</div><div style="font-size:2rem;font-family:var(--font-serif);font-weight:700;">${summary.total_words}</div></div>
        <div class="surface-card"><div style="font-size:0.82rem;color:var(--ink-muted);">Avg AI Score</div><div style="font-size:2rem;font-family:var(--font-serif);font-weight:700;">${summary.average_ai_score || "—"}</div></div>
      </div>

      <div class="grid-2" style="margin-bottom:2rem;">
        <div class="surface-card">
          <h3>AI Score Trends</h3>
          <canvas id="scores-chart" height="220"></canvas>
        </div>
        <div class="surface-card">
          <h3>Writing Word Activity</h3>
          <canvas id="activity-chart" height="220"></canvas>
        </div>
      </div>

      <div class="surface-card">
        <h3 style="margin-bottom:1rem;">Writing Goals</h3>
        <form id="goal-form" style="display:flex;gap:0.75rem;flex-wrap:wrap;align-items:end;margin-bottom:1.5rem;">
          <div style="flex:2;min-width:180px;">
            <label class="form-label" for="g-title">Goal Title</label>
            <input class="form-control" id="g-title" placeholder="Weekly 2,000 words" required />
          </div>
          <div style="flex:1;min-width:110px;">
            <label class="form-label" for="g-words">Target Words</label>
            <input class="form-control" id="g-words" type="number" value="2000" min="50" required />
          </div>
          <div style="flex:1;min-width:110px;">
            <label class="form-label" for="g-period">Period</label>
            <select class="form-control" id="g-period">
              <option value="daily">Daily</option>
              <option value="weekly" selected>Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
          </div>
          <button class="btn btn-primary" type="submit">Add Goal</button>
        </form>
        <div id="goals-list">
          ${
            goals.length
              ? goals
                  .map(
                    (g) => `
              <div style="padding:0.85rem 0;border-top:1px solid var(--border-hairline);display:flex;justify-content:space-between;align-items:center;gap:1rem;">
                <div style="flex:1;">
                  <strong>${escapeHtml(g.title)}</strong> <span class="badge">${escapeHtml(g.period)}</span>
                  <div style="font-size:0.84rem;color:var(--ink-muted);margin-top:0.25rem;">
                    ${g.current_words} / ${g.target_words} words (${g.word_progress_pct}%)
                  </div>
                </div>
                <button class="btn btn-outline btn-sm del-goal-btn" data-id="${g.id}" type="button">Remove</button>
              </div>
            `
                  )
                  .join("")
              : `<p style="color:var(--ink-muted);">No writing goals set yet.</p>`
          }
        </div>
      </div>
    </section>
  `;

  const scoresChart = new Chart(document.getElementById("scores-chart"), {
    type: "line",
    data: {
      labels: score_trends.map((s, i) => s.date || `#${i + 1}`),
      datasets: [
        { label: "Grammar", data: score_trends.map((s) => s.grammar_score), borderColor: "#5b4b8a" },
        { label: "Style", data: score_trends.map((s) => s.style_score), borderColor: "#2e6f4e" },
        { label: "Clarity", data: score_trends.map((s) => s.clarity_score), borderColor: "#9a6717" },
      ],
    },
  });

  const activityChart = new Chart(document.getElementById("activity-chart"), {
    type: "bar",
    data: {
      labels: writing_activity.map((a) => a.date),
      datasets: [{ label: "Words", data: writing_activity.map((a) => a.words), backgroundColor: "#5b4b8a" }],
    },
  });

  document.getElementById("goal-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    await apiClient.post("/analytics/goals", {
      title: document.getElementById("g-title").value.trim(),
      target_words: Number(document.getElementById("g-words").value),
      period: document.getElementById("g-period").value,
    });
    showToast("Goal added!", "success");
    renderAnalytics(container, navigate);
  });

  document.querySelectorAll(".del-goal-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      await apiClient.delete(`/analytics/goals/${btn.dataset.id}`);
      showToast("Goal removed.", "success");
      renderAnalytics(container, navigate);
    });
  });

  return () => {
    scoresChart.destroy();
    activityChart.destroy();
  };
}

export function renderProfileSettings(container, navigate) {
  const user = getUser();
  if (!user) {
    navigate("/login");
    return;
  }

  container.innerHTML = `
    <section class="container section-pad" style="max-width:620px;">
      <div class="surface-card">
        <div class="eyebrow">Account &amp; Preferences</div>
        <h1 style="font-size:2.2rem;margin-bottom:1.25rem;">Profile &amp; Settings</h1>
        <form id="profile-form">
          <div class="form-group">
            <label class="form-label" for="p-name">Display Name</label>
            <input class="form-control" id="p-name" value="${escapeHtml(user.name)}" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="p-bio">Author Bio</label>
            <textarea class="form-control" id="p-bio" rows="3">${escapeHtml(user.bio || "")}</textarea>
          </div>
          <div class="form-group">
            <label class="form-label" for="p-genres">Preferred Genres (comma-separated)</label>
            <input class="form-control" id="p-genres" value="${escapeHtml((user.preferred_genres || []).join(", "))}" />
          </div>
          <hr style="border:none;border-top:1px solid var(--border-hairline);margin:1.25rem 0;" />
          <div class="form-group">
            <label class="form-label" for="p-cur-pw">Current Password (only to change password)</label>
            <input class="form-control" id="p-cur-pw" type="password" />
          </div>
          <div class="form-group">
            <label class="form-label" for="p-new-pw">New Password</label>
            <input class="form-control" id="p-new-pw" type="password" minlength="8" />
          </div>
          <button class="btn btn-primary" type="submit">Save Changes</button>
        </form>
      </div>
    </section>
  `;

  document.getElementById("profile-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const payload = {
        name: document.getElementById("p-name").value.trim(),
        bio: document.getElementById("p-bio").value.trim(),
        preferred_genres: document
          .getElementById("p-genres")
          .value.split(",")
          .map((g) => g.trim())
          .filter(Boolean),
      };
      const newPw = document.getElementById("p-new-pw").value;
      if (newPw) {
        payload.current_password = document.getElementById("p-cur-pw").value;
        payload.new_password = newPw;
      }
      const res = await apiClient.put("/auth/profile", payload);
      setUser(res.user);
      showToast("Profile updated.", "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  });
}
