import { apiClient } from "../api/client.js";
import { getUser } from "../store/auth.js";
import { escapeHtml, showToast } from "../utils/html.js";

export async function renderAdmin(container, navigate) {
  const user = getUser();
  if (!user || (user.role !== "admin" && user.role !== "moderator")) {
    showToast("Administrator access required.", "error");
    navigate("/");
    return;
  }

  container.innerHTML = `<div class="text-center text-muted py-5">Loading administration console...</div>`;

  try {
    const [overview, reportsData, writingsData, usersData] = await Promise.all([
      apiClient.get("/admin/overview"),
      apiClient.get("/admin/reports"),
      apiClient.get("/admin/writings"),
      user.role === "admin" ? apiClient.get("/admin/users") : Promise.resolve({ items: [] }),
    ]);

    container.innerHTML = `
      <div class="row row-deck row-cards mb-4">
        <div class="col-sm-6 col-lg-3"><div class="card card-body"><div class="subheader">Total Users</div><div class="h1 mb-0 font-serif">${overview.total_users}</div></div></div>
        <div class="col-sm-6 col-lg-3"><div class="card card-body"><div class="subheader">Total Writings</div><div class="h1 mb-0 font-serif">${overview.total_writings}</div></div></div>
        <div class="col-sm-6 col-lg-3"><div class="card card-body"><div class="subheader">Published</div><div class="h1 mb-0 font-serif">${overview.published_writings}</div></div></div>
        <div class="col-sm-6 col-lg-3"><div class="card card-body"><div class="subheader">Open Reports</div><div class="h1 mb-0 font-serif text-danger">${overview.open_reports}</div></div></div>
      </div>

      <div class="card mb-4">
        <div class="card-header"><h3 class="card-title font-serif">Content Reports Queue</h3></div>
        <div class="table-responsive">
          <table class="table table-vcenter card-table">
            <thead><tr><th>ID</th><th>Reason</th><th>Target</th><th>Status</th><th class="w-1">Actions</th></tr></thead>
            <tbody>
              ${
                reportsData.items.length
                  ? reportsData.items
                      .map(
                        (r) => `
                  <tr>
                    <td>#${r.id}</td>
                    <td>${escapeHtml(r.reason)}</td>
                    <td class="text-muted small">Writing: ${r.writing_id || "—"} &middot; Comment: ${r.comment_id || "—"}</td>
                    <td><span class="badge bg-secondary-lt">${escapeHtml(r.status)}</span></td>
                    <td>
                      <div class="btn-list flex-nowrap">
                        <button class="btn btn-outline-success btn-sm resolve-rep-btn" data-id="${r.id}" data-status="resolved" type="button">Resolve</button>
                        <button class="btn btn-outline-secondary btn-sm resolve-rep-btn" data-id="${r.id}" data-status="dismissed" type="button">Dismiss</button>
                      </div>
                    </td>
                  </tr>
                `
                      )
                      .join("")
                  : `<tr><td colspan="5" class="text-center text-muted">No reports in queue.</td></tr>`
              }
            </tbody>
          </table>
        </div>
      </div>

      <div class="card mb-4">
        <div class="card-header"><h3 class="card-title font-serif">Content Moderation</h3></div>
        <div class="table-responsive">
          <table class="table table-vcenter card-table">
            <thead><tr><th>Title</th><th>Author</th><th>Genre</th><th>Status</th><th class="w-1">Moderate</th></tr></thead>
            <tbody>
              ${writingsData.items
                .map(
                  (w) => `
                <tr>
                  <td><strong>${escapeHtml(w.title)}</strong></td>
                  <td class="text-muted">${escapeHtml(w.author_name || "Writer")}</td>
                  <td class="text-muted">${escapeHtml(w.genre)}</td>
                  <td><span class="badge bg-purple-lt">${escapeHtml(w.status)}</span></td>
                  <td>
                    <div class="btn-list flex-nowrap">
                      <button class="btn btn-outline-danger btn-sm mod-w-btn" data-id="${w.id}" data-status="flagged" type="button">Flag</button>
                      <button class="btn btn-outline-success btn-sm mod-w-btn" data-id="${w.id}" data-status="published" type="button">Publish</button>
                      <button class="btn btn-outline-secondary btn-sm mod-w-btn" data-id="${w.id}" data-status="archived" type="button">Archive</button>
                    </div>
                  </td>
                </tr>
              `
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </div>

      ${
        user.role === "admin"
          ? `
        <div class="card">
          <div class="card-header"><h3 class="card-title font-serif">User Management</h3></div>
          <div class="table-responsive">
            <table class="table table-vcenter card-table">
              <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th class="w-1">Action</th></tr></thead>
              <tbody>
                ${usersData.items
                  .map(
                    (u) => `
                  <tr>
                    <td><strong>${escapeHtml(u.name)}</strong></td>
                    <td class="text-muted">${escapeHtml(u.email)}</td>
                    <td><span class="badge bg-purple-lt">${escapeHtml(u.role)}</span></td>
                    <td><span class="badge ${u.is_active ? "bg-green-lt" : "bg-yellow-lt"}">${u.is_active ? "active" : "disabled"}</span></td>
                    <td>
                      <button class="btn btn-outline-secondary btn-sm toggle-user-btn" data-id="${u.id}" data-active="${!u.is_active}" type="button">
                        ${u.is_active ? "Disable" : "Activate"}
                      </button>
                    </td>
                  </tr>
                `
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        </div>
      `
          : ""
      }
    `;

    container.querySelectorAll(".resolve-rep-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await apiClient.patch(`/admin/reports/${btn.dataset.id}`, {
          status: btn.dataset.status,
          resolution_note: `Marked ${btn.dataset.status} by ${user.name}`,
        });
        showToast("Report updated.", "success");
        renderAdmin(container, navigate);
      });
    });

    container.querySelectorAll(".mod-w-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await apiClient.patch(`/admin/writings/${btn.dataset.id}`, {
          status: btn.dataset.status,
        });
        showToast("Writing status updated.", "success");
        renderAdmin(container, navigate);
      });
    });

    container.querySelectorAll(".toggle-user-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await apiClient.patch(`/admin/users/${btn.dataset.id}`, {
          is_active: btn.dataset.active === "true",
        });
        showToast("User status updated.", "success");
        renderAdmin(container, navigate);
      });
    });
  } catch (err) {
    container.innerHTML = `<div class="card card-body text-danger">${escapeHtml(err.message)}</div>`;
  }
}
