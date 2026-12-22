import { Editor } from "@tiptap/core";
import CharacterCount from "@tiptap/extension-character-count";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import TextAlign from "@tiptap/extension-text-align";
import Underline from "@tiptap/extension-underline";
import StarterKit from "@tiptap/starter-kit";
import { apiClient } from "../api/client.js";
import {
  loadAiStatusBadge,
  renderFeedbackPanelShell,
  renderFeedbackReport,
} from "../components/aiFeedbackPanel.js";
import { getUser } from "../store/auth.js";
import { escapeHtml, sanitizeHtml, showApologyModal, showInfoModal, showToast } from "../utils/html.js";

export async function renderEditorPage(container, writingId, navigate) {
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
    <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
      <div class="d-flex gap-2 align-items-center">
        <button id="toggle-left-panel" class="btn btn-outline-secondary btn-sm" type="button">Drafts Panel</button>
        <button id="toggle-right-panel" class="btn btn-outline-secondary btn-sm" type="button">AI Panel</button>
        <span id="autosave-status" class="badge bg-secondary-lt">Ready</span>
      </div>
      <div class="d-flex gap-2 flex-wrap align-items-center">
        <button id="find-replace-toggle" class="btn btn-outline-secondary btn-sm" type="button">Find &amp; Replace</button>
        <button id="preview-toggle-btn" class="btn btn-outline-secondary btn-sm" type="button">Preview</button>
        <button id="save-version-btn" class="btn btn-primary btn-sm" type="button">Save Version</button>
        ${
          currentWriting
            ? `<button id="publish-toggle-btn" class="btn ${
                currentWriting.status === "published" ? "btn-outline-warning" : "btn-outline-success"
              } btn-sm" type="button">${
                currentWriting.status === "published" ? "Unpublish" : "Publish"
              }</button>`
            : ""
        }
      </div>
    </div>

    <div class="editor-workspace" id="editor-workspace">
      <!-- LEFT REGION: Drafts, Folders, Recent Writing -->
      <aside class="editor-side-panel editor-left-panel card">
        <div class="card-header py-2">
          <h4 class="card-title small text-uppercase text-muted mb-0">Manuscripts</h4>
        </div>
        <div class="card-body p-2">
          <div class="mb-2">
            <div class="small fw-semibold text-muted px-2 mb-1">Folders</div>
            <div class="d-flex flex-wrap gap-1 px-1">
              <button class="btn btn-outline-secondary btn-sm folder-filter active" data-type="">All</button>
              <button class="btn btn-outline-secondary btn-sm folder-filter" data-type="story">Stories</button>
              <button class="btn btn-outline-secondary btn-sm folder-filter" data-type="poem">Poems</button>
              <button class="btn btn-outline-secondary btn-sm folder-filter" data-type="essay">Essays</button>
            </div>
          </div>
          <div class="small fw-semibold text-muted px-2 mt-3 mb-1">Recent Writings</div>
          <div id="left-drafts-list" class="list-group list-group-flush small">
            <div class="p-2 text-muted">Loading...</div>
          </div>
        </div>
      </aside>

      <!-- CENTER REGION: Writing Canvas & Toolbar -->
      <section class="card">
        <div class="card-body">
          <div class="row g-2 mb-3">
            <div class="col-md-6">
              <label class="form-label small" for="w-title">Title</label>
              <input class="form-control" id="w-title" value="${escapeHtml(currentWriting?.title || "")}" placeholder="Untitled Manuscript" />
            </div>
            <div class="col-md-3">
              <label class="form-label small" for="w-type">Form</label>
              <select class="form-select" id="w-type">
                ${["story", "poem", "essay", "article"]
                  .map(
                    (t) =>
                      `<option value="${t}" ${currentWriting?.writing_type === t ? "selected" : ""}>${
                        t.charAt(0).toUpperCase() + t.slice(1)
                      }</option>`
                  )
                  .join("")}
              </select>
            </div>
            <div class="col-md-3">
              <label class="form-label small" for="w-genre">Genre</label>
              <input class="form-control" id="w-genre" value="${escapeHtml(currentWriting?.genre || "Literary Fiction")}" />
            </div>
          </div>

          <div id="find-replace-bar" class="border rounded p-2 mb-2" style="display:none;background:var(--bg-ivory-alt);border-color:var(--border-hairline)!important;">
            <div class="row g-2 align-items-center">
              <div class="col-sm-4"><input id="find-input" class="form-control form-control-sm" placeholder="Find text..." /></div>
              <div class="col-sm-4"><input id="replace-input" class="form-control form-control-sm" placeholder="Replace with..." /></div>
              <div class="col-sm-4 d-flex gap-1">
                <button id="replace-all-btn" class="btn btn-primary btn-sm" type="button">Replace All</button>
                <button id="close-find-btn" class="btn btn-outline-secondary btn-sm" type="button">Close</button>
              </div>
            </div>
          </div>

          <div id="editor-container">
            <div class="tiptap-toolbar" role="toolbar" aria-label="Formatting toolbar">
              <button class="btn btn-outline-secondary btn-sm" data-cmd="paragraph" type="button">P</button>
              <button class="btn btn-outline-secondary btn-sm" data-cmd="h1" type="button">H1</button>
              <button class="btn btn-outline-secondary btn-sm" data-cmd="h2" type="button">H2</button>
              <button class="btn btn-outline-secondary btn-sm" data-cmd="bold" type="button"><strong>B</strong></button>
              <button class="btn btn-outline-secondary btn-sm" data-cmd="italic" type="button"><em>I</em></button>
              <button class="btn btn-outline-secondary btn-sm" data-cmd="underline" type="button"><u>U</u></button>
              <button class="btn btn-outline-secondary btn-sm" data-cmd="bulletList" type="button">&bull; List</button>
              <button class="btn btn-outline-secondary btn-sm" data-cmd="orderedList" type="button">1. List</button>
              <button class="btn btn-outline-secondary btn-sm" data-cmd="blockquote" type="button">&ldquo;Quote&rdquo;</button>
              <button class="btn btn-outline-secondary btn-sm" data-cmd="link" type="button">Link</button>
              <button class="btn btn-outline-secondary btn-sm" data-cmd="alignLeft" type="button">Left</button>
              <button class="btn btn-outline-secondary btn-sm" data-cmd="alignCenter" type="button">Center</button>
              <button class="btn btn-outline-secondary btn-sm" data-cmd="alignRight" type="button">Right</button>
              <button class="btn btn-outline-secondary btn-sm" data-cmd="undo" type="button">Undo</button>
              <button class="btn btn-outline-secondary btn-sm" data-cmd="redo" type="button">Redo</button>
            </div>
            <div id="tiptap-editor" class="tiptap-surface"></div>
          </div>

          <div id="preview-container" class="border rounded p-4 font-serif" style="display:none;font-size:1.25rem;line-height:1.85;min-height:430px;"></div>

          <div class="d-flex justify-content-between align-items-center mt-2 small text-muted">
            <span id="word-char-count">0 words &middot; 0 characters</span>
            <span>Version: <strong id="version-badge">v${currentWriting?.current_version_number || 1}</strong></span>
          </div>

          <div class="mt-3 pt-3 border-top">
            <div class="eyebrow mb-2">Version History</div>
            <div id="versions-list" class="small text-muted">Save a draft to track version snapshots.</div>
          </div>
        </div>
      </section>

      <!-- RIGHT REGION: AI Feedback Panel -->
      <aside class="editor-side-panel editor-right-panel">
        ${renderFeedbackPanelShell()}
      </aside>
    </div>
  `;

  // Collapsible side panels (auto-collapse left panel on mobile for distraction-free writing)
  const workspaceEl = document.getElementById("editor-workspace");
  if (window.innerWidth < 1120) {
    workspaceEl.classList.add("left-collapsed");
  }
  document.getElementById("toggle-left-panel").addEventListener("click", () => {
    workspaceEl.classList.toggle("left-collapsed");
  });
  document.getElementById("toggle-right-panel").addEventListener("click", () => {
    workspaceEl.classList.toggle("right-collapsed");
  });

  // Initialize Tiptap Vanilla JS Editor
  const editor = new Editor({
    element: document.getElementById("tiptap-editor"),
    extensions: [
      StarterKit,
      Underline,
      Link.configure({ openOnClick: false }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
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

  // Toolbar actions
  document.querySelectorAll(".tiptap-toolbar button").forEach((btn) => {
    btn.addEventListener("click", () => {
      const cmd = btn.dataset.cmd;
      const chain = editor.chain().focus();
      if (cmd === "paragraph") chain.setParagraph().run();
      else if (cmd === "h1") chain.toggleHeading({ level: 1 }).run();
      else if (cmd === "h2") chain.toggleHeading({ level: 2 }).run();
      else if (cmd === "bold") chain.toggleBold().run();
      else if (cmd === "italic") chain.toggleItalic().run();
      else if (cmd === "underline") chain.toggleUnderline().run();
      else if (cmd === "bulletList") chain.toggleBulletList().run();
      else if (cmd === "orderedList") chain.toggleOrderedList().run();
      else if (cmd === "blockquote") chain.toggleBlockquote().run();
      else if (cmd === "alignLeft") chain.setTextAlign("left").run();
      else if (cmd === "alignCenter") chain.setTextAlign("center").run();
      else if (cmd === "alignRight") chain.setTextAlign("right").run();
      else if (cmd === "undo") chain.undo().run();
      else if (cmd === "redo") chain.redo().run();
      else if (cmd === "link") {
        const url = window.prompt("Enter URL:");
        if (url) chain.setLink({ href: url }).run();
      }
    });
  });

  // Find & Replace
  const findBar = document.getElementById("find-replace-bar");
  document.getElementById("find-replace-toggle").addEventListener("click", () => {
    findBar.style.display = findBar.style.display === "none" ? "block" : "none";
  });
  document.getElementById("close-find-btn").addEventListener("click", () => {
    findBar.style.display = "none";
  });
  document.getElementById("replace-all-btn").addEventListener("click", () => {
    const findVal = document.getElementById("find-input").value;
    const replaceVal = document.getElementById("replace-input").value;
    if (!findVal) return;
    const html = editor.getHTML();
    const updated = html.split(findVal).join(escapeHtml(replaceVal));
    editor.commands.setContent(updated, true);
    showToast("Replaced occurrences.", "success");
  });

  // Autosave
  let autosaveTimer = null;
  editor.on("update", () => {
    updateCounters();
    if (!currentWriting) return;
    const statusEl = document.getElementById("autosave-status");
    if (statusEl) statusEl.textContent = "Unsaved changes";
    clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(async () => {
      try {
        await apiClient.patch(`/writings/${currentWriting.id}/autosave`, {
          title: document.getElementById("w-title").value.trim() || "Untitled Manuscript",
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

  // Left panel drafts loader
  async function loadLeftDrafts(filterType = "") {
    const listEl = document.getElementById("left-drafts-list");
    try {
      const data = await apiClient.get(`/writings?per_page=15${filterType ? `&writing_type=${filterType}` : ""}`);
      if (!data.items?.length) {
        listEl.innerHTML = `<div class="p-2 text-muted">No manuscripts yet.</div>`;
        return;
      }
      listEl.innerHTML = data.items
        .map(
          (w) => `
        <a href="/editor/${w.id}" data-route="/editor/${w.id}" class="list-group-item list-group-item-action ${
            currentWriting?.id === w.id ? "active" : ""
          }">
          <div class="fw-semibold text-truncate">${escapeHtml(w.title)}</div>
          <div class="text-muted" style="font-size:0.75rem;">${escapeHtml(w.writing_type)} &middot; ${w.word_count}w</div>
        </a>
      `
        )
        .join("");
    } catch {
      listEl.innerHTML = `<div class="p-2 text-danger">Failed to load drafts.</div>`;
    }
  }

  document.querySelectorAll(".folder-filter").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".folder-filter").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      loadLeftDrafts(btn.dataset.type);
    });
  });

  // Save explicit version
  async function saveExplicitVersion() {
    const payload = {
      title: document.getElementById("w-title").value.trim() || "Untitled Manuscript",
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

  // Preview toggle
  let previewMode = false;
  document.getElementById("preview-toggle-btn").addEventListener("click", () => {
    previewMode = !previewMode;
    const ed = document.getElementById("editor-container");
    const pv = document.getElementById("preview-container");
    if (previewMode) {
      pv.innerHTML = sanitizeHtml(editor.getHTML());
      ed.style.display = "none";
      pv.style.display = "block";
    } else {
      ed.style.display = "block";
      pv.style.display = "none";
    }
  });

  // Publish toggle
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
        showInfoModal({
          title: currentWriting.status === "published" ? "Manuscript Published" : "Moved to Drafts",
          message:
            currentWriting.status === "published"
              ? `"${currentWriting.title}" is now live in the InkCircle community anthology for peer critique and ratings.`
              : `"${currentWriting.title}" has been unpublished and returned to your private drafts.`,
          tone: "success",
        });
      } catch (err) {
        showInfoModal({ title: "Unable to Update Status", message: err.message, tone: "apology" });
      }
    });
  }

  // Version history
  async function loadVersions() {
    if (!currentWriting) return;
    const listEl = document.getElementById("versions-list");
    const res = await apiClient.get(`/writings/${currentWriting.id}/versions`);
    listEl.innerHTML = res.versions
      .map(
        (v) => `
      <div class="d-flex justify-content-between align-items-center py-1 border-bottom">
        <div>
          <strong>v${v.version_number}</strong> &middot; ${v.word_count} words
          <span class="text-muted ms-2">${escapeHtml(v.change_note)}</span>
        </div>
        <button class="btn btn-outline-secondary btn-sm restore-ver-btn" data-vid="${v.id}" type="button">Restore</button>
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

  // AI Feedback execution with Apology Pop-up on failure
  async function runAiAnalysis() {
    const btn = document.getElementById("run-ai-btn");
    try {
      if (!currentWriting) {
        await saveExplicitVersion();
      } else {
        await apiClient.patch(`/writings/${currentWriting.id}/autosave`, {
          content: editor.getHTML(),
          plain_text: editor.getText(),
        });
      }
      btn.disabled = true;
      btn.textContent = "Analyzing...";
      const res = await apiClient.post(`/ai/analyze/${currentWriting.id}`, {
        feedback_type: document.getElementById("ai-type").value,
        feedback_tone: document.getElementById("ai-tone").value,
      });
      renderFeedbackReport(res.feedback);
      showToast("AI editorial analysis ready.", "success");
    } catch (err) {
      showApologyModal(err.message, runAiAnalysis);
    } finally {
      btn.disabled = false;
      btn.textContent = "Analyze Current Draft";
    }
  }

  document.getElementById("run-ai-btn").addEventListener("click", runAiAnalysis);

  await loadAiStatusBadge();
  await loadLeftDrafts("");
  if (currentWriting) {
    await loadVersions();
    try {
      const hist = await apiClient.get(`/ai/history/${currentWriting.id}`);
      if (hist.reports?.length) renderFeedbackReport(hist.reports[0]);
    } catch {
      // ignore
    }
  }

  return () => {
    clearTimeout(autosaveTimer);
    editor.destroy();
  };
}
