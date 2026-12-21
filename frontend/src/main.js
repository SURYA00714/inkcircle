import { bindNavbarEvents, renderNavbar } from "./components/navbar.js";
import { renderAdmin } from "./pages/admin.js";
import {
  renderAbout,
  renderAuthorProfile,
  renderExplore,
  renderFeatures,
  renderLanding,
  renderLogin,
  renderRegister,
  renderStoryDetail,
} from "./pages/public.js";
import {
  renderAnalytics,
  renderDashboard,
  renderEditor,
  renderProfileSettings,
} from "./pages/workspace.js";
import { loadSession } from "./store/auth.js";

let currentCleanup = null;

async function renderRoute(path) {
  if (typeof currentCleanup === "function") {
    currentCleanup();
    currentCleanup = null;
  }

  await loadSession();
  const root = document.getElementById("app");
  if (!root) return;

  root.innerHTML = `
    ${renderNavbar(path, navigate)}
    <main id="page-content"></main>
    <footer class="site-footer">
      <div class="container" style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:1rem;">
        <span>InkCircle &mdash; AI-Powered Creative Writing &amp; Feedback Platform</span>
        <span>Built with Flask, Neon PostgreSQL, Vite, Tiptap &amp; Three.js</span>
      </div>
    </footer>
  `;
  bindNavbarEvents(navigate);

  const pageEl = document.getElementById("page-content");

  if (path === "/") {
    currentCleanup = await renderLanding(pageEl, navigate);
  } else if (path === "/about") {
    renderAbout(pageEl);
  } else if (path === "/features") {
    renderFeatures(pageEl);
  } else if (path === "/explore" || path === "/community") {
    await renderExplore(pageEl, navigate);
  } else if (path.startsWith("/story/")) {
    const id = path.split("/")[2];
    await renderStoryDetail(pageEl, id, navigate);
  } else if (path.startsWith("/author/")) {
    const id = path.split("/")[2];
    await renderAuthorProfile(pageEl, id);
  } else if (path === "/login") {
    renderLogin(pageEl, navigate);
  } else if (path === "/register") {
    renderRegister(pageEl, navigate);
  } else if (path === "/dashboard") {
    await renderDashboard(pageEl, navigate);
  } else if (path === "/editor" || path.startsWith("/editor/")) {
    const id = path.split("/")[2] || null;
    currentCleanup = await renderEditor(pageEl, id, navigate);
  } else if (path === "/analytics") {
    currentCleanup = await renderAnalytics(pageEl, navigate);
  } else if (path === "/profile") {
    renderProfileSettings(pageEl, navigate);
  } else if (path === "/admin") {
    await renderAdmin(pageEl, navigate);
  } else {
    pageEl.innerHTML = `<div class="container section-pad"><div class="empty-state"><h2>Page Not Found</h2><a href="/" data-route="/" class="btn btn-primary">Return Home</a></div></div>`;
  }
}

export function navigate(path) {
  if (window.location.pathname !== path) {
    window.history.pushState({}, "", path);
  }
  window.scrollTo(0, 0);
  renderRoute(path);
}

document.addEventListener("click", (e) => {
  const link = e.target.closest("a[data-route]");
  if (!link) return;
  e.preventDefault();
  navigate(link.getAttribute("data-route"));
});

window.addEventListener("popstate", () => {
  renderRoute(window.location.pathname);
});

renderRoute(window.location.pathname);
