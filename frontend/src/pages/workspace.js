import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
} from "chart.js";

Chart.register(
  LineController,
  LineElement,
  PointElement,
  BarController,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend
);
import { apiClient } from "../api/client.js";
import { getUser, setUser } from "../store/auth.js";
import { escapeHtml, showConfirmModal, showToast } from "../utils/html.js";

export async function renderDashboard(container, navigate) {
  const user = getUser();
  if (!user) {
    navigate("/login");
    return;
  }

  container.innerHTML = `
    <div class="card mb-4">
      <div class="card-header">
        <h3 class="card-title font-serif" style="font-size:1.35rem;">Import Manuscript (.txt or .docx)</h3>
      </div>
      <div class="card-body">
        <form id="import-form" class="row g-3 align-items-end">
          <div class="col-md-5">
            <label class="form-label" for="import-file">Document File</label>
            <input class="form-control" id="import-file" type="file" accept=".txt,.docx" required />
          </div>
          <div class="col-md-2">
            <label class="form-label" for="import-type">Form</label>
            <select class="form-select" id="import-type">
              <option value="story">Story</option>
              <option value="poem">Poem</option>
              <option value="essay">Essay</option>
              <option value="article">Article</option>
            </select>
          </div>
          <div class="col-md-3">
            <label class="form-label" for="import-genre">Genre</label>
            <input class="form-control" id="import-genre" value="Literary Fiction" />
          </div>
          <div class="col-md-2">
            <button class="btn btn-primary w-100" type="submit">Import</button>
          </div>
        </form>
      </div>
    </div>

    <div class="d-flex gap-2 mb-3 flex-wrap">
      <button class="btn btn-primary btn-sm dash-tab" data-status="">All Works</button>
      <button class="btn btn-outline-secondary btn-sm dash-tab" data-status="draft">Saved Drafts</button>
      <button class="btn btn-outline-secondary btn-sm dash-tab" data-status="published">Published</button>
      <button class="btn btn-outline-secondary btn-sm dash-tab" data-status="bookmarks">Bookmarks</button>
    </div>

    <div id="dash-writings-grid" class="row g-3">
      <div class="col-12 text-center text-muted py-4">Loading your manuscripts...</div>
    </div>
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
        grid.innerHTML = `<div class="col-12"><div class="card card-body text-center text-muted">No manuscripts found in this view.</div></div>`;
        return;
      }

      grid.innerHTML = items
        .map((w) => {
          const isBookmarkView = filterStatus === "bookmarks";
          const targetRoute = isBookmarkView ? `/story/${w.id}` : `/editor/${w.id}`;
          return `
          <div class="col-md-4">
            <div class="card h-100">
              <div class="card-body d-flex flex-column justify-content-between">
                <div>
                  <div class="d-flex justify-content-between mb-2">
                    <span class="badge bg-purple-lt">${escapeHtml(w.writing_type)}</span>
                    <span class="badge ${w.status === "published" ? "bg-green-lt" : "bg-yellow-lt"}">${escapeHtml(w.status)}</span>
                  </div>
                  <h3 class="font-serif mb-1" style="font-size:1.4rem;">${escapeHtml(w.title)}</h3>
                  <div class="text-muted small mb-3">${escapeHtml(w.genre)} &middot; ${w.word_count} words &middot; v${w.current_version_number}</div>
                </div>
                <div class="d-flex gap-2 pt-2 border-top">
                  <a href="${targetRoute}" data-route="${targetRoute}" class="btn btn-primary btn-sm">${isBookmarkView ? "Read" : "Open Editor"}</a>
                  ${
                    !isBookmarkView
                      ? `<button class="btn btn-outline-danger btn-sm delete-writing-btn" data-id="${w.id}" data-title="${escapeHtml(w.title)}" type="button">Delete</button>`
                      : ""
                  }
                </div>
              </div>
            </div>
          </div>
        `;
        })
        .join("");

      grid.querySelectorAll(".delete-writing-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          showConfirmModal({
            title: "Delete Manuscript",
            body: `Delete "${btn.dataset.title}" and all its saved versions?`,
            confirmLabel: "Delete",
            onConfirm: async () => {
              await apiClient.delete(`/writings/${btn.dataset.id}`);
              showToast("Manuscript deleted.", "success");
              loadList(filterStatus);
            },
          });
        });
      });
    } catch (err) {
      grid.innerHTML = `<div class="col-12"><div class="card card-body text-danger">${escapeHtml(err.message)}</div></div>`;
    }
  }

  document.querySelectorAll(".dash-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".dash-tab").forEach((t) => {
        t.classList.remove("btn-primary");
        t.classList.add("btn-outline-secondary");
      });
      tab.classList.remove("btn-outline-secondary");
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

export async function renderAnalytics(container, navigate) {
  const user = getUser();
  if (!user) {
    navigate("/login");
    return () => {};
  }

  container.innerHTML = `<div class="text-center text-muted py-5">Loading progress analytics...</div>`;
  const [{ summary, score_trends, writing_activity }, { goals }] = await Promise.all([
    apiClient.get("/analytics/progress"),
    apiClient.get("/analytics/goals"),
  ]);

  container.innerHTML = `
    <div class="row row-deck row-cards mb-4">
      <div class="col-sm-6 col-lg-3"><div class="card card-body"><div class="subheader">Total Writings</div><div class="h1 mb-0 font-serif">${summary.total_writings}</div></div></div>
      <div class="col-sm-6 col-lg-3"><div class="card card-body"><div class="subheader">Published Works</div><div class="h1 mb-0 font-serif">${summary.total_published}</div></div></div>
      <div class="col-sm-6 col-lg-3"><div class="card card-body"><div class="subheader">Total Words</div><div class="h1 mb-0 font-serif">${summary.total_words}</div></div></div>
      <div class="col-sm-6 col-lg-3"><div class="card card-body"><div class="subheader">Avg AI Score</div><div class="h1 mb-0 font-serif">${summary.average_ai_score || "—"}</div></div></div>
    </div>

    <div class="row g-3 mb-4">
      <div class="col-lg-6">
        <div class="card">
          <div class="card-header"><h3 class="card-title font-serif">AI Score Trends</h3></div>
          <div class="card-body"><canvas id="scores-chart" height="220"></canvas></div>
        </div>
      </div>
      <div class="col-lg-6">
        <div class="card">
          <div class="card-header"><h3 class="card-title font-serif">Writing Word Activity</h3></div>
          <div class="card-body"><canvas id="activity-chart" height="220"></canvas></div>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header"><h3 class="card-title font-serif">Writing Goals</h3></div>
      <div class="card-body">
        <form id="goal-form" class="row g-3 align-items-end mb-4">
          <div class="col-md-5">
            <label class="form-label" for="g-title">Goal Title</label>
            <input class="form-control" id="g-title" placeholder="Weekly 2,000 words" required />
          </div>
          <div class="col-md-3">
            <label class="form-label" for="g-words">Target Words</label>
            <input class="form-control" id="g-words" type="number" value="2000" min="50" required />
          </div>
          <div class="col-md-2">
            <label class="form-label" for="g-period">Period</label>
            <select class="form-select" id="g-period">
              <option value="daily">Daily</option>
              <option value="weekly" selected>Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
          </div>
          <div class="col-md-2">
            <button class="btn btn-primary w-100" type="submit">Add Goal</button>
          </div>
        </form>
        <div>
          ${
            goals.length
              ? goals
                  .map(
                    (g) => `
              <div class="d-flex justify-content-between align-items-center py-2 border-top">
                <div class="flex-grow-1 me-3">
                  <strong>${escapeHtml(g.title)}</strong> <span class="badge bg-purple-lt ms-1">${escapeHtml(g.period)}</span>
                  <div class="small text-muted mt-1">${g.current_words} / ${g.target_words} words (${g.word_progress_pct}%)</div>
                  <div class="progress progress-sm mt-1" style="max-width:340px;">
                    <div class="progress-bar bg-primary" style="width:${g.word_progress_pct}%"></div>
                  </div>
                </div>
                <button class="btn btn-outline-danger btn-sm del-goal-btn" data-id="${g.id}" type="button">Remove</button>
              </div>
            `
                  )
                  .join("")
              : `<p class="text-muted mb-0">No writing goals set yet.</p>`
          }
        </div>
      </div>
    </div>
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
    <div class="card" style="max-width:640px;">
      <div class="card-header"><h3 class="card-title font-serif">Writer Profile &amp; Account Settings</h3></div>
      <div class="card-body">
        <form id="profile-form">
          <div class="mb-3">
            <label class="form-label" for="p-name">Display Name</label>
            <input class="form-control" id="p-name" value="${escapeHtml(user.name)}" required />
          </div>
          <div class="mb-3">
            <label class="form-label" for="p-bio">Author Bio</label>
            <textarea class="form-control" id="p-bio" rows="3">${escapeHtml(user.bio || "")}</textarea>
          </div>
          <div class="mb-3">
            <label class="form-label" for="p-genres">Preferred Genres (comma-separated)</label>
            <input class="form-control" id="p-genres" value="${escapeHtml((user.preferred_genres || []).join(", "))}" />
          </div>
          <hr />
          <div class="mb-3">
            <label class="form-label" for="p-cur-pw">Current Password (only to change password)</label>
            <input class="form-control" id="p-cur-pw" type="password" />
          </div>
          <div class="mb-3">
            <label class="form-label" for="p-new-pw">New Password</label>
            <input class="form-control" id="p-new-pw" type="password" minlength="8" />
          </div>
          <button class="btn btn-primary" type="submit">Save Changes</button>
        </form>
      </div>
    </div>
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
