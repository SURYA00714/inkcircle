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

  container.innerHTML = `<div class="container section-pad"><div class="empty-state">Loading administration console...</div></div>`;

  try {
    const [overview, reportsData, writingsData, usersData] = await Promise.all([
      apiClient.get("/admin/overview"),
      apiClient.get("/admin/reports"),
      apiClient.get("/admin/writings"),
      user.role === "admin" ? apiClient.get("/admin/users") : Promise.resolve({ items: [] }),
    ]);

    container.innerHTML = `
      <section class="container section-pad">
        <div class="eyebrow">Moderation &amp; Governance</div>
        <h1 style="font-size:2.4rem;margin-bottom:1.5rem;">Administration Console</h1>

        <div class="grid-4" style="margin-bottom:2rem;">
          <div class="surface-card"><div style="font-size:0.82rem;color:var(--ink-muted);">Total Users</div><div style="font-size:2rem;font-family:var(--font-serif);font-weight:700;">${overview.total_users}</div></div>
          <div class="surface-card"><div style="font-size:0.82rem;color:var(--ink-muted);">Total Writings</div><div style="font-size:2rem;font-family:var(--font-serif);font-weight:700;">${overview.total_writings}</div></div>
          <div class="surface-card"><div style="font-size:0.82rem;color:var(--ink-muted);">Published</div><div style="font-size:2rem;font-family:var(--font-serif);font-weight:700;">${overview.published_writings}</div></div>
          <div class="surface-card"><div style="font-size:0.82rem;color:var(--ink-muted);">Open Reports</div><div style="font-size:2rem;font-family:var(--font-serif);font-weight:700;color:var(--status-danger);">${overview.open_reports}</div></div>
        </div>

        <div class="surface-card" style="margin-bottom:2rem;">
          <h3 style="margin-bottom:1rem;">Content Reports</h3>
          ${
            reportsData.items.length
              ? reportsData.items
                  .map(
                    (r) => `
              <div style="padding:0.85rem 0;border-top:1px solid var(--border-hairline);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.75rem;">
                <div>
                  <strong>#${r.id} &middot; ${escapeHtml(r.reason)}</strong>
                  <span class="badge" style="margin-left:0.5rem;">${escapeHtml(r.status)}</span>
                  <div style="font-size:0.84rem;color:var(--ink-muted);">Writing ID: ${r.writing_id || "—"} &middot; Comment ID: ${r.comment_id || "—"}</div>
                </div>
                <div style="display:flex;gap:0.5rem;">
                  <button class="btn btn-outline btn-sm resolve-rep-btn" data-id="${r.id}" data-status="resolved" type="button">Resolve</button>
                  <button class="btn btn-outline btn-sm resolve-rep-btn" data-id="${r.id}" data-status="dismissed" type="button">Dismiss</button>
                </div>
              </div>
            `
                  )
                  .join("")
              : `<p style="color:var(--ink-muted);">No reports in queue.</p>`
          }
        </div>

        <div class="surface-card" style="margin-bottom:2rem;">
          <h3 style="margin-bottom:1rem;">Content Moderation</h3>
          ${writingsData.items
            .map(
              (w) => `
            <div style="padding:0.75rem 0;border-top:1px solid var(--border-hairline);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.75rem;">
              <div>
                <strong>${escapeHtml(w.title)}</strong> <span class="badge">${escapeHtml(w.status)}</span>
                <div style="font-size:0.82rem;color:var(--ink-muted);">By ${escapeHtml(w.author_name || "Writer")} &middot; ${escapeHtml(w.genre)}</div>
              </div>
              <div style="display:flex;gap:0.45rem;">
                <button class="btn btn-outline btn-sm mod-w-btn" data-id="${w.id}" data-status="flagged" type="button">Flag</button>
                <button class="btn btn-outline btn-sm mod-w-btn" data-id="${w.id}" data-status="published" type="button">Publish</button>
                <button class="btn btn-outline btn-sm mod-w-btn" data-id="${w.id}" data-status="archived" type="button">Archive</button>
              </div>
            </div>
          `
            )
            .join("")}
        </div>

        ${
          user.role === "admin"
            ? `
          <div class="surface-card">
            <h3 style="margin-bottom:1rem;">User Management</h3>
            ${usersData.items
              .map(
                (u) => `
              <div style="padding:0.75rem 0;border-top:1px solid var(--border-hairline);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.75rem;">
                <div>
                  <strong>${escapeHtml(u.name)}</strong> (${escapeHtml(u.email)})
                  <span class="badge" style="margin-left:0.4rem;">${escapeHtml(u.role)}</span>
                  <span class="badge ${u.is_active ? "badge-success" : "badge-warning"}">${u.is_active ? "active" : "disabled"}</span>
                </div>
                <div style="display:flex;gap:0.45rem;">
                  <button class="btn btn-outline btn-sm toggle-user-btn" data-id="${u.id}" data-active="${!u.is_active}" type="button">
                    ${u.is_active ? "Disable" : "Activate"}
                  </button>
                </div>
              </div>
            `
              )
              .join("")}
          </div>
        `
            : ""
        }
      </section>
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
    container.innerHTML = `<div class="container section-pad"><div class="empty-state">${escapeHtml(err.message)}</div></div>`;
  }
}
