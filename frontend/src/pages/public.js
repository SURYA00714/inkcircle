import { apiClient } from "../api/client.js";
import { renderStoryCard } from "../components/storyCard.js";
import { getUser, setUser } from "../store/auth.js";
import { escapeHtml, sanitizeHtml, showToast } from "../utils/html.js";

const GENRE_DISCOVERY = [
  "Literary Fiction",
  "Poetry",
  "Fantasy",
  "Sci-Fi",
  "Mystery",
  "Personal Essay",
  "Drama",
  "Memoir",
];

function bindHorizontalDrag(el) {
  if (!el) return;
  let isDown = false;
  let startX = 0;
  let scrollLeft = 0;

  el.addEventListener("mousedown", (e) => {
    isDown = true;
    startX = e.pageX - el.offsetLeft;
    scrollLeft = el.scrollLeft;
  });
  el.addEventListener("mouseleave", () => {
    isDown = false;
  });
  el.addEventListener("mouseup", () => {
    isDown = false;
  });
  el.addEventListener("mousemove", (e) => {
    if (!isDown) return;
    e.preventDefault();
    const x = e.pageX - el.offsetLeft;
    el.scrollLeft = scrollLeft - (x - startX) * 1.4;
  });
}

export async function renderLanding(container) {
  container.innerHTML = `
    <section class="hero-editorial">
      <div class="ink-container hero-grid">
        <div>
          <div class="eyebrow">Literary Studio &amp; Peer Circle</div>
          <h1 class="hero-title">Write with clarity.<br/>Revise with intention.</h1>
          <p class="hero-lead">
            InkCircle pairs a distraction-free manuscript studio with genre-aware AI critique
            for stories, poems, and essays—plus a thoughtful community of fellow writers.
          </p>
          <div class="d-flex gap-3 flex-wrap">
            <a href="/register" data-route="/register" class="btn btn-primary">Start Writing Free</a>
            <a href="/explore" data-route="/explore" class="btn btn-outline-secondary">Explore Anthology</a>
          </div>
        </div>
        <div class="hero-canvas-wrap" id="hero-book-canvas" aria-label="Interactive 3D open book"></div>
      </div>
    </section>

    <section class="editorial-section">
      <div class="ink-container">
        <div class="row align-items-center g-5">
          <div class="col-lg-5">
            <div class="eyebrow">Brand Introduction</div>
            <h2 style="font-size:2.4rem;">One calm room for every draft.</h2>
          </div>
          <div class="col-lg-7">
            <p class="text-muted mb-0" style="font-size:1.08rem;">
              Writers often juggle word processors that only catch typos, scattered feedback across social feeds,
              and no record of how their prose improves. InkCircle unites drafting, versioning, AI editorial analysis,
              and peer critique in one literary workspace.
            </p>
          </div>
        </div>
      </div>
    </section>

    <section class="editorial-section" style="background:var(--bg-ivory-alt);">
      <div class="ink-container">
        <div class="eyebrow">Writing Workflow</div>
        <h2 style="font-size:2.3rem;margin-bottom:2rem;">From first line to published voice</h2>
        <div class="row g-4">
          <div class="col-md-4"><div class="paper-card h-100"><h3>01. Compose &amp; Import</h3><p class="text-muted mb-0">Draft in Tiptap with autosave or import existing .txt and .docx manuscripts with full version history.</p></div></div>
          <div class="col-md-4"><div class="paper-card h-100"><h3>02. Analyze &amp; Refine</h3><p class="text-muted mb-0">Run genre-specific AI critique for poetry, fiction, or essays. Accept or reject sentence suggestions without losing your voice.</p></div></div>
          <div class="col-md-4"><div class="paper-card h-100"><h3>03. Publish &amp; Track</h3><p class="text-muted mb-0">Share with the writing circle, gather peer ratings and replies, and watch your craft metrics rise over time.</p></div></div>
        </div>
      </div>
    </section>

    <section class="editorial-section">
      <div class="ink-container">
        <div class="row g-4 align-items-stretch">
          <div class="col-lg-6">
            <div class="paper-card h-100">
              <div class="eyebrow">Writing Editor Showcase</div>
              <h3 style="font-size:1.9rem;">Three-Region Distraction-Free Studio</h3>
              <p class="text-muted">
                Keep drafts and folders on the left, your Tiptap manuscript canvas in the center with live word counts,
                and collapsible AI editorial notes on the right.
              </p>
              <a href="/editor" data-route="/editor" class="btn btn-outline-secondary btn-sm">Open Editor</a>
            </div>
          </div>
          <div class="col-lg-6">
            <div class="paper-card h-100">
              <div class="eyebrow">AI Feedback Showcase</div>
              <h3 style="font-size:1.9rem;">Original vs. Suggested Diffs</h3>
              <p class="text-muted">
                Choose your feedback focus (grammar, style, clarity, plot, tone) and editorial tone. Every suggestion
                presents side-by-side reasoning you control.
              </p>
              <a href="/features" data-route="/features" class="btn btn-outline-secondary btn-sm">Explore Capabilities</a>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="editorial-section" style="background:var(--bg-ivory-alt);">
      <div class="ink-container">
        <div class="d-flex justify-content-between align-items-end flex-wrap gap-3 mb-4">
          <div>
            <div class="eyebrow">Community Showcase</div>
            <h2 style="font-size:2.3rem;margin-bottom:0;">Recent Voices in the Circle</h2>
          </div>
          <a href="/explore" data-route="/explore" class="btn btn-outline-secondary btn-sm">Browse All Works &rarr;</a>
        </div>
        <div class="drag-strip" id="landing-community-strip">
          <div class="paper-card drag-card text-muted">Loading recent published works...</div>
        </div>
      </div>
    </section>

    <section class="editorial-section">
      <div class="ink-container">
        <div class="row align-items-center g-4">
          <div class="col-lg-7">
            <div class="eyebrow">Writing Progress Showcase</div>
            <h2 style="font-size:2.3rem;">Measure your growth across every draft.</h2>
            <p class="text-muted mb-0">
              Track total words, published works, grammar &amp; style score trends across versions, and set custom
              daily, weekly, or monthly writing goals.
            </p>
          </div>
          <div class="col-lg-5 text-lg-end">
            <a href="/register" data-route="/register" class="btn btn-primary btn-lg">Begin Your First Draft</a>
          </div>
        </div>
      </div>
    </section>
  `;

  // Populate live community strip
  const strip = document.getElementById("landing-community-strip");
  bindHorizontalDrag(strip);
  apiClient
    .get("/community/writings?per_page=6")
    .then((data) => {
      if (!strip) return;
      if (!data.items?.length) {
        strip.innerHTML = `<div class="paper-card drag-card text-muted">No published works yet. Be the first writer to publish!</div>`;
        return;
      }
      strip.innerHTML = data.items
        .map((w) => `<div class="drag-card">${renderStoryCard(w)}</div>`)
        .join("");
    })
    .catch(() => {
      if (strip) strip.innerHTML = `<div class="paper-card drag-card text-muted">Connect the Flask API to load live community stories.</div>`;
    });

  // Lazy-load Interactive Flipping Book
  const canvasWrap = document.getElementById("hero-book-canvas");
  if (canvasWrap) {
    const { mountInteractiveBook } = await import("../components/interactiveBook.js");
    return mountInteractiveBook(canvasWrap);
  }
  return () => {};
}

export function renderAbout(container) {
  container.innerHTML = `
    <section class="editorial-section">
      <div class="ink-container" style="max-width:820px;">
        <div class="eyebrow">About InkCircle</div>
        <h1 style="font-size:3rem;margin-bottom:1.25rem;">Built for writers who value craft over noise.</h1>
        <p class="text-muted" style="font-size:1.1rem;">
          InkCircle was conceived to solve three everyday challenges for emerging and practiced writers:
          word processors that miss narrative craft, slow or inconsistent feedback loops, and the lack of
          longitudinal progress tracking across revisions.
        </p>
        <div class="paper-card mt-4">
          <h3>Our Editorial Principle</h3>
          <p class="text-muted mb-0">
            AI should illuminate options—never erase the author's voice. Every suggestion in InkCircle
            is presented transparently against the exact draft version analyzed, leaving final creative
            authority in the writer's hands.
          </p>
        </div>
      </div>
    </section>
  `;
}

export function renderFeatures(container) {
  container.innerHTML = `
    <section class="editorial-section">
      <div class="ink-container">
        <div class="eyebrow">Capabilities</div>
        <h1 style="font-size:2.9rem;margin-bottom:2rem;">Crafted for every stage of writing</h1>
        <div class="row g-4">
          <div class="col-md-4"><div class="paper-card h-100"><h3>Tiptap Manuscript Editor</h3><p class="text-muted mb-0">Rich formatting, headings, blockquotes, alignment, links, find &amp; replace, undo/redo, and autosave.</p></div></div>
          <div class="col-md-4"><div class="paper-card h-100"><h3>DOCX &amp; TXT Import</h3><p class="text-muted mb-0">Upload existing documents directly into editable, versioned drafts.</p></div></div>
          <div class="col-md-4"><div class="paper-card h-100"><h3>Genre-Specific AI</h3><p class="text-muted mb-0">Tailored critique strategies for poetry, fiction, and essays/articles.</p></div></div>
          <div class="col-md-4"><div class="paper-card h-100"><h3>Version Snapshots</h3><p class="text-muted mb-0">Save revision milestones with change notes and restore any prior version.</p></div></div>
          <div class="col-md-4"><div class="paper-card h-100"><h3>Peer Writing Circle</h3><p class="text-muted mb-0">Publish stories, collect constructive critiques, nested replies, ratings, likes, and bookmarks.</p></div></div>
          <div class="col-md-4"><div class="paper-card h-100"><h3>Progress Analytics</h3><p class="text-muted mb-0">Visualize grammar, style, and clarity trends alongside custom word-count goals.</p></div></div>
        </div>
      </div>
    </section>
  `;
}

export async function renderExplore(container) {
  container.innerHTML = `
    <section class="editorial-section">
      <div class="ink-container">
        <div class="eyebrow">Community &amp; Genre Discovery</div>
        <h1 style="font-size:2.7rem;margin-bottom:1.25rem;">Explore Published Works</h1>

        <div class="d-flex flex-wrap gap-2 mb-4" id="genre-pills">
          <button class="btn btn-primary btn-sm genre-pill" data-genre="">All Genres</button>
          ${GENRE_DISCOVERY.map(
            (g) => `<button class="btn btn-outline-secondary btn-sm genre-pill" data-genre="${escapeHtml(g)}">${escapeHtml(g)}</button>`
          ).join("")}
        </div>

        <form id="explore-filter-form" class="card mb-4">
          <div class="card-body row g-3 align-items-end">
            <div class="col-md-5">
              <label class="form-label" for="search-q">Search</label>
              <input class="form-control" id="search-q" placeholder="Title, keyword, or theme..." />
            </div>
            <div class="col-md-3">
              <label class="form-label" for="filter-type">Form</label>
              <select class="form-select" id="filter-type">
                <option value="">All Forms</option>
                <option value="story">Story</option>
                <option value="poem">Poem</option>
                <option value="essay">Essay</option>
                <option value="article">Article</option>
              </select>
            </div>
            <div class="col-md-2">
              <label class="form-label" for="filter-genre">Genre</label>
              <input class="form-control" id="filter-genre" placeholder="Genre..." />
            </div>
            <div class="col-md-2">
              <button class="btn btn-primary w-100" type="submit">Filter</button>
            </div>
          </div>
        </form>

        <div id="explore-results" class="row g-4">
          <div class="col-12 text-center text-muted py-5">Loading published works...</div>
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
        resultsEl.innerHTML = `<div class="col-12"><div class="paper-card text-center text-muted">No published works match your filters yet.</div></div>`;
        return;
      }
      resultsEl.innerHTML = data.items
        .map((w) => `<div class="col-md-4">${renderStoryCard(w)}</div>`)
        .join("");
    } catch (err) {
      resultsEl.innerHTML = `<div class="col-12"><div class="paper-card text-center text-danger">${escapeHtml(err.message)}</div></div>`;
    }
  }

  document.querySelectorAll(".genre-pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      document.querySelectorAll(".genre-pill").forEach((p) => {
        p.classList.remove("btn-primary");
        p.classList.add("btn-outline-secondary");
      });
      pill.classList.remove("btn-outline-secondary");
      pill.classList.add("btn-primary");
      document.getElementById("filter-genre").value = pill.dataset.genre;
      loadFeed();
    });
  });

  document.getElementById("explore-filter-form").addEventListener("submit", (e) => {
    e.preventDefault();
    loadFeed();
  });

  await loadFeed();
}

export async function renderStoryDetail(container, writingId, navigate) {
  container.innerHTML = `<div class="ink-container py-5 text-center text-muted">Loading story...</div>`;
  try {
    const { writing } = await apiClient.get(`/community/writings/${writingId}`);
    const user = getUser();

    const renderComments = (comments) => {
      if (!comments.length) return `<p class="text-muted">No comments yet. Share thoughtful feedback below.</p>`;
      return comments
        .map(
          (c) => `
        <div class="border-start ps-3 mb-3" style="border-color:var(--border-hairline)!important;">
          <div class="small text-muted mb-1">
            <strong>${escapeHtml(c.author_name)}</strong>
            ${c.is_constructive_feedback ? `<span class="badge bg-purple-lt ms-2">Peer Critique</span>` : ""}
          </div>
          <p class="mb-1">${escapeHtml(c.body)}</p>
          ${user ? `<button class="btn btn-outline-secondary btn-sm reply-btn" data-cid="${c.id}" type="button">Reply</button>` : ""}
          ${c.replies?.length ? `<div class="mt-3">${renderComments(c.replies)}</div>` : ""}
        </div>
      `
        )
        .join("");
    };

    container.innerHTML = `
      <article class="ink-container py-5" style="max-width:860px;">
        <div class="mb-2">
          <span class="badge bg-purple-lt">${escapeHtml(writing.writing_type)}</span>
          <span class="text-muted small ms-2">${escapeHtml(writing.genre)}</span>
        </div>
        <h1 style="font-size:clamp(2.2rem,4vw,3.3rem);margin-bottom:0.6rem;">${escapeHtml(writing.title)}</h1>
        <p class="text-muted mb-4">
          By <a href="/author/${writing.user_id}" data-route="/author/${writing.user_id}" style="text-decoration:underline;">${escapeHtml(writing.author_name)}</a>
          &middot; ${writing.word_count} words &middot; &#9733; ${writing.avg_rating} (${writing.rating_count} ratings)
        </p>

        <div class="paper-card font-serif mb-4" style="font-size:1.25rem;line-height:1.85;">
          ${sanitizeHtml(writing.content)}
        </div>

        <div class="paper-card d-flex flex-wrap gap-3 align-items-center justify-content-between mb-4">
          <div class="d-flex gap-2 flex-wrap">
            <button id="like-btn" class="btn ${writing.viewer_liked ? "btn-primary" : "btn-outline-secondary"} btn-sm" type="button">
              &#9829; Like (${writing.likes_count})
            </button>
            <button id="bookmark-btn" class="btn ${writing.viewer_bookmarked ? "btn-primary" : "btn-outline-secondary"} btn-sm" type="button">
              ${writing.viewer_bookmarked ? "Bookmarked" : "Bookmark"}
            </button>
            <button id="report-btn" class="btn btn-outline-danger btn-sm" type="button">Report</button>
          </div>
          <div class="d-flex align-items-center gap-1">
            <span class="small text-muted me-1">Rate:</span>
            ${[1, 2, 3, 4, 5]
              .map(
                (s) =>
                  `<button class="btn ${writing.viewer_rating === s ? "btn-primary" : "btn-outline-secondary"} btn-sm rate-btn" data-score="${s}" type="button">${s}&#9733;</button>`
              )
              .join("")}
          </div>
        </div>

        <section class="paper-card">
          <h3 class="mb-3">Community Feedback &amp; Discussion</h3>
          ${
            user
              ? `
            <form id="comment-form" class="mb-4">
              <input type="hidden" id="comment-parent-id" value="" />
              <div class="mb-2">
                <textarea id="comment-body" class="form-control" rows="3" placeholder="Share constructive feedback or thoughts..." required></textarea>
              </div>
              <div class="d-flex justify-content-between align-items-center flex-wrap gap-2">
                <label class="form-check mb-0">
                  <input class="form-check-input" type="checkbox" id="constructive-check" />
                  <span class="form-check-label small">Mark as constructive peer critique</span>
                </label>
                <button class="btn btn-primary btn-sm" type="submit">Post Comment</button>
              </div>
            </form>
          `
              : `<p class="text-muted mb-3"><a href="/login" data-route="/login" style="text-decoration:underline;">Sign in</a> to like, rate, or leave peer feedback.</p>`
          }
          <div>${renderComments(writing.comments || [])}</div>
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
    container.innerHTML = `<div class="ink-container py-5"><div class="paper-card text-danger">${escapeHtml(err.message)}</div></div>`;
  }
}

export async function renderAuthorProfile(container, userId) {
  container.innerHTML = `<div class="ink-container py-5 text-center text-muted">Loading author profile...</div>`;
  try {
    const [{ user }, { items }] = await Promise.all([
      apiClient.get(`/users/${userId}`),
      apiClient.get(`/community/writings?author_id=${userId}`),
    ]);
    container.innerHTML = `
      <section class="ink-container py-5">
        <div class="paper-card mb-4">
          <div class="eyebrow">Author Profile</div>
          <h1 style="font-size:2.4rem;">${escapeHtml(user.name)}</h1>
          <p class="text-muted">${escapeHtml(user.bio || "No bio added yet.")}</p>
          <div class="small text-muted">Published works: ${user.published_count}</div>
        </div>
        <h2 class="mb-3">Published Works</h2>
        <div class="row g-4">
          ${
            items.length
              ? items.map((w) => `<div class="col-md-4">${renderStoryCard(w)}</div>`).join("")
              : `<div class="col-12"><div class="paper-card text-muted">No published works yet.</div></div>`
          }
        </div>
      </section>
    `;
  } catch (err) {
    container.innerHTML = `<div class="ink-container py-5"><div class="paper-card text-danger">${escapeHtml(err.message)}</div></div>`;
  }
}

export function renderLogin(container, navigate) {
  container.innerHTML = `
    <section class="py-5">
      <div class="ink-container" style="max-width:460px;">
        <div class="card">
          <div class="card-body p-4">
            <div class="eyebrow">Welcome Back</div>
            <h1 class="font-serif mb-3" style="font-size:2.1rem;">Sign in to InkCircle</h1>
            <form id="login-form">
              <div class="mb-3">
                <label class="form-label" for="login-email">Email</label>
                <input class="form-control" id="login-email" type="email" required />
              </div>
              <div class="mb-3">
                <label class="form-label" for="login-password">Password</label>
                <input class="form-control" id="login-password" type="password" required />
              </div>
              <button class="btn btn-primary w-100" type="submit">Sign In</button>
            </form>
            <div class="mt-3 pt-3 border-top">
              <div class="small text-muted mb-2">Quick Access (One-Click):</div>
              <div class="d-flex gap-2">
                <button id="quick-writer-btn" class="btn btn-outline-secondary btn-sm flex-fill" type="button">Writer</button>
                <button id="quick-admin-btn" class="btn btn-outline-secondary btn-sm flex-fill" type="button">Admin</button>
              </div>
            </div>
            <p class="mt-3 mb-0 small text-muted">
              New to InkCircle? <a href="/register" data-route="/register" style="text-decoration:underline;">Create an account</a>
            </p>
          </div>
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

  const handleQuickLogin = async (role) => {
    try {
      const res = await apiClient.post("/auth/quick-login", { role });
      setUser(res.user, res.access_token);
      showToast(`Signed in as ${res.user.name}.`, "success");
      navigate(role === "admin" ? "/admin" : "/dashboard");
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  document.getElementById("quick-writer-btn")?.addEventListener("click", () => handleQuickLogin("writer"));
  document.getElementById("quick-admin-btn")?.addEventListener("click", () => handleQuickLogin("admin"));
}

export function renderRegister(container, navigate) {
  container.innerHTML = `
    <section class="py-5">
      <div class="ink-container" style="max-width:480px;">
        <div class="card">
          <div class="card-body p-4">
            <div class="eyebrow">Join the Circle</div>
            <h1 class="font-serif mb-3" style="font-size:2.1rem;">Create your writer account</h1>
            <form id="register-form">
              <div class="mb-3">
                <label class="form-label" for="reg-name">Full Name</label>
                <input class="form-control" id="reg-name" required minlength="2" />
              </div>
              <div class="mb-3">
                <label class="form-label" for="reg-email">Email</label>
                <input class="form-control" id="reg-email" type="email" required />
              </div>
              <div class="mb-3">
                <label class="form-label" for="reg-password">Password (min 8 chars)</label>
                <input class="form-control" id="reg-password" type="password" required minlength="8" />
              </div>
              <div class="mb-3">
                <label class="form-label" for="reg-genres">Preferred Genres (comma-separated)</label>
                <input class="form-control" id="reg-genres" placeholder="Literary Fiction, Poetry, Essays" />
              </div>
              <button class="btn btn-primary w-100" type="submit">Create Account</button>
            </form>
            <p class="mt-3 mb-0 small text-muted">
              Already have an account? <a href="/login" data-route="/login" style="text-decoration:underline;">Sign in</a>
            </p>
          </div>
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
