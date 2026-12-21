import { apiClient } from "../api/client.js";
import { getUser, setUser } from "../store/auth.js";
import { escapeHtml, showToast } from "../utils/html.js";

export async function renderLanding(container, navigate) {
  container.innerHTML = `
    <section class="hero-section">
      <div class="container hero-grid">
        <div>
          <div class="eyebrow">Literary Studio &amp; Peer Circle</div>
          <h1 class="hero-title">Write with clarity.<br/>Revise with intention.</h1>
          <p class="hero-lead">
            InkCircle pairs a distraction-free manuscript studio with genre-aware AI critique
            for stories, poems, and essays—plus a thoughtful community of fellow writers.
          </p>
          <div style="display:flex;gap:0.85rem;flex-wrap:wrap;">
            <a href="/register" data-route="/register" class="btn btn-primary">Start Writing Free</a>
            <a href="/explore" data-route="/explore" class="btn btn-outline">Explore Works</a>
          </div>
        </div>
        <div class="hero-canvas-wrap" id="hero-book-canvas" aria-label="Interactive 3D open book"></div>
      </div>
    </section>

    <section class="section-pad">
      <div class="container">
        <div class="eyebrow">The Craft Loop</div>
        <h2 style="font-size:2.2rem;margin-bottom:1.75rem;">From first draft to published voice</h2>
        <div class="grid-3">
          <article class="surface-card">
            <h3>1. Compose &amp; Version</h3>
            <p style="color:var(--ink-muted);margin-bottom:0;">
              Draft stories, poems, essays, and articles in a rich-text editor with autosave,
              DOCX/TXT import, and restorable version snapshots.
            </p>
          </article>
          <article class="surface-card">
            <h3>2. Genre-Aware AI Critique</h3>
            <p style="color:var(--ink-muted);margin-bottom:0;">
              Receive structured feedback on grammar, clarity, tone, structure, and plot—never
              overwriting your voice without your explicit approval.
            </p>
          </article>
          <article class="surface-card">
            <h3>3. Peer Circle &amp; Growth</h3>
            <p style="color:var(--ink-muted);margin-bottom:0;">
              Publish to the community, gather constructive critiques and ratings, and track
              your writing score trends over time.
            </p>
          </article>
        </div>
      </div>
    </section>
  `;

  // Lazy-load Three.js scene
  const canvasWrap = document.getElementById("hero-book-canvas");
  if (canvasWrap) {
    const { mountHeroBook } = await import("../three/heroBook.js");
    return mountHeroBook(canvasWrap);
  }
  return () => {};
}

export function renderAbout(container) {
  container.innerHTML = `
    <section class="section-pad">
      <div class="container" style="max-width:820px;">
        <div class="eyebrow">About InkCircle</div>
        <h1 style="font-size:2.8rem;margin-bottom:1rem;">Built for writers who value craft over noise.</h1>
        <p style="color:var(--ink-muted);font-size:1.05rem;">
          New and experienced writers often struggle with scattered tools: a word processor that only
          checks spelling, slow feedback loops, and no clear record of how their craft evolves across drafts.
        </p>
        <div class="surface-card" style="margin-top:1.75rem;">
          <h3>Our Philosophy</h3>
          <p style="color:var(--ink-muted);margin-bottom:0;">
            AI should act as a thoughtful editorial mirror—highlighting grammar, rhythm, and structural
            opportunities while always preserving the author's authentic voice.
          </p>
        </div>
      </div>
    </section>
  `;
}

export function renderFeatures(container) {
  container.innerHTML = `
    <section class="section-pad">
      <div class="container">
        <div class="eyebrow">Platform Capabilities</div>
        <h1 style="font-size:2.8rem;margin-bottom:2rem;">Everything in one literary workspace</h1>
        <div class="grid-3">
          <div class="surface-card"><h3>Rich-Text &amp; DOCX Import</h3><p style="color:var(--ink-muted);">Tiptap editor with word/character counters, autosave, and instant .txt/.docx import.</p></div>
          <div class="surface-card"><h3>Version History</h3><p style="color:var(--ink-muted);">Every saved revision is preserved with change notes and one-click restore.</p></div>
          <div class="surface-card"><h3>Separate Genre Strategies</h3><p style="color:var(--ink-muted);">Distinct editorial prompts for poetry, fiction, and essays/articles.</p></div>
          <div class="surface-card"><h3>Accept / Reject Diffs</h3><p style="color:var(--ink-muted);">Review original versus suggested sentences side by side before deciding.</p></div>
          <div class="surface-card"><h3>Community Critique</h3><p style="color:var(--ink-muted);">Genre filters, search, star ratings, likes, bookmarks, and nested replies.</p></div>
          <div class="surface-card"><h3>Progress Analytics</h3><p style="color:var(--ink-muted);">Track grammar, style, clarity trends, word activity, and custom writing goals.</p></div>
        </div>
      </div>
    </section>
  `;
}

export async function renderExplore(container, navigate) {
  container.innerHTML = `
    <section class="section-pad">
      <div class="container">
        <div class="eyebrow">Community Anthology</div>
        <h1 style="font-size:2.6rem;margin-bottom:1.25rem;">Explore Published Works</h1>
        <form id="explore-filter-form" class="surface-card" style="margin-bottom:1.75rem;display:flex;gap:0.85rem;flex-wrap:wrap;align-items:end;">
          <div style="flex:2;min-width:200px;">
            <label class="form-label" for="search-q">Search</label>
            <input class="form-control" id="search-q" placeholder="Title, keyword, or theme..." />
          </div>
          <div style="flex:1;min-width:150px;">
            <label class="form-label" for="filter-type">Form</label>
            <select class="form-control" id="filter-type">
              <option value="">All Forms</option>
              <option value="story">Story</option>
              <option value="poem">Poem</option>
              <option value="essay">Essay</option>
              <option value="article">Article</option>
            </select>
          </div>
          <div style="flex:1;min-width:150px;">
            <label class="form-label" for="filter-genre">Genre</label>
            <input class="form-control" id="filter-genre" placeholder="e.g. Fantasy, Drama" />
          </div>
          <button class="btn btn-primary" type="submit">Filter</button>
        </form>
        <div id="explore-results" class="grid-3">
          <div class="empty-state">Loading published works...</div>
        </div>
      </div>
    </section>
  `;

  async function loadFeed() {
    const q = document.getElementById("search-q").value.trim();
    const type = document.getElementById("filter-type").value;
    const genre = document.getElementById("filter-genre").value.trim();
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (type) params.set("writing_type", type);
    if (genre) params.set("genre", genre);

    const resultsEl = document.getElementById("explore-results");
    try {
      const data = await apiClient.get(`/community/writings?${params.toString()}`);
      if (!data.items.length) {
        resultsEl.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">No published works match your filters yet.</div>`;
        return;
      }
      resultsEl.innerHTML = data.items
        .map(
          (w) => `
        <article class="surface-card" style="display:flex;flex-direction:column;justify-content:space-between;">
          <div>
            <div style="display:flex;justify-content:space-between;gap:0.5rem;margin-bottom:0.65rem;">
              <span class="badge">${escapeHtml(w.writing_type)}</span>
              <span style="font-size:0.82rem;color:var(--ink-muted);">${escapeHtml(w.genre)}</span>
            </div>
            <h3 style="font-size:1.45rem;margin-bottom:0.4rem;">
              <a href="/story/${w.id}" data-route="/story/${w.id}">${escapeHtml(w.title)}</a>
            </h3>
            <p style="font-size:0.85rem;color:var(--ink-subtle);margin-bottom:0.75rem;">
              By <a href="/author/${w.user_id}" data-route="/author/${w.user_id}" style="text-decoration:underline;">${escapeHtml(w.author_name || "Writer")}</a>
              &middot; ${w.word_count} words
            </p>
            <p style="color:var(--ink-muted);font-size:0.92rem;">${escapeHtml(w.excerpt || "")}</p>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;padding-top:0.85rem;border-top:1px solid var(--border-hairline);font-size:0.85rem;color:var(--ink-muted);">
            <span>&#9733; ${w.avg_rating || "—"} (${w.rating_count}) &middot; &#9829; ${w.likes_count}</span>
            <a href="/story/${w.id}" data-route="/story/${w.id}" class="btn btn-outline btn-sm">Read</a>
          </div>
        </article>
      `
        )
        .join("");
    } catch (err) {
      resultsEl.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">${escapeHtml(err.message)}</div>`;
    }
  }

  document.getElementById("explore-filter-form").addEventListener("submit", (e) => {
    e.preventDefault();
    loadFeed();
  });

  await loadFeed();
}

export async function renderStoryDetail(container, writingId, navigate) {
  container.innerHTML = `<div class="container section-pad"><div class="empty-state">Loading story...</div></div>`;
  try {
    const { writing } = await apiClient.get(`/community/writings/${writingId}`);
    const user = getUser();

    const renderComments = (comments) => {
      if (!comments.length) return `<p style="color:var(--ink-muted);">No comments yet. Be the first to share thoughtful feedback.</p>`;
      return comments
        .map(
          (c) => `
        <div style="border-left:2px solid var(--border-hairline);padding-left:1rem;margin-bottom:1rem;">
          <div style="font-size:0.85rem;color:var(--ink-muted);margin-bottom:0.25rem;">
            <strong>${escapeHtml(c.author_name)}</strong>
            ${c.is_constructive_feedback ? `<span class="badge" style="margin-left:0.4rem;">Peer Critique</span>` : ""}
          </div>
          <p style="margin:0 0 0.4rem;">${escapeHtml(c.body)}</p>
          ${user ? `<button class="btn btn-outline btn-sm reply-btn" data-cid="${c.id}" type="button">Reply</button>` : ""}
          ${c.replies?.length ? `<div style="margin-top:0.75rem;">${renderComments(c.replies)}</div>` : ""}
        </div>
      `
        )
        .join("");
    };

    container.innerHTML = `
      <article class="container section-pad" style="max-width:840px;">
        <div style="margin-bottom:1rem;">
          <span class="badge">${escapeHtml(writing.writing_type)}</span>
          <span style="margin-left:0.5rem;color:var(--ink-muted);font-size:0.9rem;">${escapeHtml(writing.genre)}</span>
        </div>
        <h1 style="font-size:clamp(2.2rem,4vw,3.2rem);margin-bottom:0.6rem;">${escapeHtml(writing.title)}</h1>
        <p style="color:var(--ink-muted);margin-bottom:1.5rem;">
          By <a href="/author/${writing.user_id}" data-route="/author/${writing.user_id}" style="text-decoration:underline;">${escapeHtml(writing.author_name)}</a>
          &middot; ${writing.word_count} words &middot; &#9733; ${writing.avg_rating} (${writing.rating_count} ratings)
        </p>

        <div class="surface-card font-serif" style="font-size:1.25rem;line-height:1.8;margin-bottom:1.75rem;">
          ${writing.content}
        </div>

        <div class="surface-card" style="display:flex;flex-wrap:wrap;gap:0.75rem;align-items:center;justify-content:space-between;margin-bottom:2rem;">
          <div style="display:flex;gap:0.6rem;flex-wrap:wrap;">
            <button id="like-btn" class="btn ${writing.viewer_liked ? "btn-primary" : "btn-outline"} btn-sm" type="button">
              &#9829; Like (${writing.likes_count})
            </button>
            <button id="bookmark-btn" class="btn ${writing.viewer_bookmarked ? "btn-primary" : "btn-outline"} btn-sm" type="button">
              ${writing.viewer_bookmarked ? "Bookmarked" : "Bookmark"}
            </button>
            <button id="report-btn" class="btn btn-outline btn-sm" type="button">Report</button>
          </div>
          <div style="display:flex;align-items:center;gap:0.4rem;">
            <span style="font-size:0.85rem;color:var(--ink-muted);">Rate:</span>
            ${[1, 2, 3, 4, 5]
              .map(
                (s) =>
                  `<button class="btn btn-outline btn-sm rate-btn" data-score="${s}" type="button" style="${
                    writing.viewer_rating === s ? "border-color:var(--accent-purple);color:var(--accent-purple);" : ""
                  }">${s}&#9733;</button>`
              )
              .join("")}
          </div>
        </div>

        <section class="surface-card">
          <h3 style="margin-bottom:1rem;">Community Feedback &amp; Discussion</h3>
          ${
            user
              ? `
            <form id="comment-form" style="margin-bottom:1.5rem;">
              <input type="hidden" id="comment-parent-id" value="" />
              <div class="form-group">
                <textarea id="comment-body" class="form-control" rows="3" placeholder="Share constructive feedback or thoughts..." required></textarea>
              </div>
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;">
                <label style="font-size:0.88rem;display:flex;align-items:center;gap:0.4rem;">
                  <input type="checkbox" id="constructive-check" /> Mark as constructive peer critique
                </label>
                <button class="btn btn-primary btn-sm" type="submit">Post Comment</button>
              </div>
            </form>
          `
              : `<p style="color:var(--ink-muted);margin-bottom:1.25rem;"><a href="/login" data-route="/login" style="text-decoration:underline;">Sign in</a> to like, rate, or leave peer feedback.</p>`
          }
          <div id="comments-list">${renderComments(writing.comments || [])}</div>
        </section>
      </article>
    `;

    const requireAuth = () => {
      if (!user) {
        showToast("Please sign in first.", "error");
        navigate("/login");
        return false;
      }
      return true;
    };

    document.getElementById("like-btn").addEventListener("click", async () => {
      if (!requireAuth()) return;
      await apiClient.post(`/community/writings/${writingId}/like`, {});
      renderStoryDetail(container, writingId, navigate);
    });

    document.getElementById("bookmark-btn").addEventListener("click", async () => {
      if (!requireAuth()) return;
      const res = await apiClient.post(`/community/writings/${writingId}/bookmark`, {});
      showToast(res.bookmarked ? "Added to bookmarks." : "Removed from bookmarks.", "success");
      renderStoryDetail(container, writingId, navigate);
    });

    document.getElementById("report-btn").addEventListener("click", async () => {
      if (!requireAuth()) return;
      const reason = window.prompt("Reason for reporting this content:");
      if (!reason) return;
      await apiClient.post("/community/reports", { writing_id: Number(writingId), reason });
      showToast("Report submitted to moderators.", "success");
    });

    document.querySelectorAll(".rate-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!requireAuth()) return;
        await apiClient.post(`/community/writings/${writingId}/rate`, {
          score: Number(btn.dataset.score),
        });
        showToast("Rating saved.", "success");
        renderStoryDetail(container, writingId, navigate);
      });
    });

    document.querySelectorAll(".reply-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const parentInput = document.getElementById("comment-parent-id");
        const textarea = document.getElementById("comment-body");
        if (parentInput && textarea) {
          parentInput.value = btn.dataset.cid;
          textarea.placeholder = `Replying to comment #${btn.dataset.cid}...`;
          textarea.focus();
        }
      });
    });

    const commentForm = document.getElementById("comment-form");
    if (commentForm) {
      commentForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const body = document.getElementById("comment-body").value.trim();
        const parentVal = document.getElementById("comment-parent-id").value;
        const isConstructive = document.getElementById("constructive-check").checked;
        await apiClient.post(`/community/writings/${writingId}/comments`, {
          body,
          parent_id: parentVal ? Number(parentVal) : null,
          is_constructive_feedback: isConstructive,
        });
        showToast("Comment posted.", "success");
        renderStoryDetail(container, writingId, navigate);
      });
    }
  } catch (err) {
    container.innerHTML = `<div class="container section-pad"><div class="empty-state">${escapeHtml(err.message)}</div></div>`;
  }
}

export async function renderAuthorProfile(container, userId) {
  container.innerHTML = `<div class="container section-pad"><div class="empty-state">Loading author profile...</div></div>`;
  try {
    const [{ user }, { items }] = await Promise.all([
      apiClient.get(`/users/${userId}`),
      apiClient.get(`/community/writings?author_id=${userId}`),
    ]);
    container.innerHTML = `
      <section class="container section-pad">
        <div class="surface-card" style="margin-bottom:2rem;">
          <div class="eyebrow">Author Profile</div>
          <h1 style="font-size:2.4rem;margin-bottom:0.4rem;">${escapeHtml(user.name)}</h1>
          <p style="color:var(--ink-muted);max-width:64ch;">${escapeHtml(user.bio || "No bio added yet.")}</p>
          <p style="font-size:0.88rem;color:var(--ink-subtle);margin-bottom:0;">Published works: ${user.published_count}</p>
        </div>
        <h2 style="margin-bottom:1.25rem;">Published Works</h2>
        <div class="grid-3">
          ${
            items.length
              ? items
                  .map(
                    (w) => `
              <article class="surface-card">
                <span class="badge">${escapeHtml(w.writing_type)}</span>
                <h3 style="margin-top:0.6rem;"><a href="/story/${w.id}" data-route="/story/${w.id}">${escapeHtml(w.title)}</a></h3>
                <p style="color:var(--ink-muted);font-size:0.9rem;">${escapeHtml(w.excerpt || "")}</p>
              </article>
            `
                  )
                  .join("")
              : `<div class="empty-state" style="grid-column:1/-1;">No published works yet.</div>`
          }
        </div>
      </section>
    `;
  } catch (err) {
    container.innerHTML = `<div class="container section-pad"><div class="empty-state">${escapeHtml(err.message)}</div></div>`;
  }
}

export function renderLogin(container, navigate) {
  container.innerHTML = `
    <section class="section-pad">
      <div class="container" style="max-width:460px;">
        <div class="surface-card">
          <div class="eyebrow">Welcome Back</div>
          <h1 style="font-size:2.1rem;margin-bottom:1.25rem;">Sign in to InkCircle</h1>
          <form id="login-form">
            <div class="form-group">
              <label class="form-label" for="login-email">Email</label>
              <input class="form-control" id="login-email" type="email" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="login-password">Password</label>
              <input class="form-control" id="login-password" type="password" required />
            </div>
            <button class="btn btn-primary" style="width:100%;" type="submit">Sign In</button>
          </form>
          <p style="margin-top:1rem;font-size:0.9rem;color:var(--ink-muted);">
            New to InkCircle? <a href="/register" data-route="/register" style="text-decoration:underline;">Create an account</a>
          </p>
        </div>
      </div>
    </section>
  `;

  document.getElementById("login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.post("/auth/login", {
        email: document.getElementById("login-email").value.trim(),
        password: document.getElementById("login-password").value,
      });
      setUser(res.user, res.access_token);
      showToast("Signed in successfully.", "success");
      navigate("/dashboard");
    } catch (err) {
      showToast(err.message, "error");
    }
  });
}

export function renderRegister(container, navigate) {
  container.innerHTML = `
    <section class="section-pad">
      <div class="container" style="max-width:480px;">
        <div class="surface-card">
          <div class="eyebrow">Join the Circle</div>
          <h1 style="font-size:2.1rem;margin-bottom:1.25rem;">Create your writer account</h1>
          <form id="register-form">
            <div class="form-group">
              <label class="form-label" for="reg-name">Full Name</label>
              <input class="form-control" id="reg-name" required minlength="2" />
            </div>
            <div class="form-group">
              <label class="form-label" for="reg-email">Email</label>
              <input class="form-control" id="reg-email" type="email" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="reg-password">Password (min 8 chars)</label>
              <input class="form-control" id="reg-password" type="password" required minlength="8" />
            </div>
            <div class="form-group">
              <label class="form-label" for="reg-genres">Preferred Genres (comma-separated)</label>
              <input class="form-control" id="reg-genres" placeholder="Literary Fiction, Poetry, Essays" />
            </div>
            <button class="btn btn-primary" style="width:100%;" type="submit">Create Account</button>
          </form>
          <p style="margin-top:1rem;font-size:0.9rem;color:var(--ink-muted);">
            Already have an account? <a href="/login" data-route="/login" style="text-decoration:underline;">Sign in</a>
          </p>
        </div>
      </div>
    </section>
  `;

  document.getElementById("register-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const genres = document
        .getElementById("reg-genres")
        .value.split(",")
        .map((g) => g.trim())
        .filter(Boolean);
      const res = await apiClient.post("/auth/register", {
        name: document.getElementById("reg-name").value.trim(),
        email: document.getElementById("reg-email").value.trim(),
        password: document.getElementById("reg-password").value,
        preferred_genres: genres,
      });
      setUser(res.user, res.access_token);
      showToast("Welcome to InkCircle!", "success");
      navigate("/dashboard");
    } catch (err) {
      showToast(err.message, "error");
    }
  });
}
