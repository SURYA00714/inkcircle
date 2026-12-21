import "@tabler/core/dist/css/tabler.min.css";
import "./styles/tokens.css";
import "./styles/main.css";

import {
  bindAppShellEvents,
  bindPublicShellEvents,
  renderAppShell,
  renderPublicShell,
} from "./components/layouts.js";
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
import { loadSession } from "./store/auth.js";

let currentCleanup = null;

const APP_ROUTES = [
  { prefix: "/dashboard", title: "Studio Dashboard" },
  { prefix: "/editor", title: "Writing Editor" },
  { prefix: "/analytics", title: "Progress Analytics" },
  { prefix: "/profile", title: "Profile & Settings" },
  { prefix: "/admin", title: "Administration & Moderation" },
];

async function renderRoute(path) {
  if (typeof currentCleanup === "function") {
    currentCleanup();
    currentCleanup = null;
  }

  await loadSession();
  const root = document.getElementById("app");
  if (!root) return;

  const appRoute = APP_ROUTES.find(
    (r) => path === r.prefix || path.startsWith(`${r.prefix}/`)
  );

  if (appRoute) {
    root.innerHTML = renderAppShell(path, appRoute.title, "");
    bindAppShellEvents(navigate);
  } else {
    root.innerHTML = renderPublicShell(path, "");
    bindPublicShellEvents(navigate);
  }

  const pageEl = document.getElementById("page-content");

  if (path === "/") {
    currentCleanup = await renderLanding(pageEl);
  } else if (path === "/about") {
    renderAbout(pageEl);
  } else if (path === "/features") {
    renderFeatures(pageEl);
  } else if (path === "/explore" || path === "/community") {
    await renderExplore(pageEl);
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
    const { renderDashboard } = await import("./pages/workspace.js");
    await renderDashboard(pageEl, navigate);
  } else if (path === "/editor" || path.startsWith("/editor/")) {
    const id = path.split("/")[2] || null;
    const { renderEditorPage } = await import("./pages/editor.js");
    currentCleanup = await renderEditorPage(pageEl, id, navigate);
  } else if (path === "/analytics") {
    const { renderAnalytics } = await import("./pages/workspace.js");
    currentCleanup = await renderAnalytics(pageEl, navigate);
  } else if (path === "/profile") {
    const { renderProfileSettings } = await import("./pages/workspace.js");
    renderProfileSettings(pageEl, navigate);
  } else if (path === "/admin") {
    const { renderAdmin } = await import("./pages/admin.js");
    await renderAdmin(pageEl, navigate);
  } else {
    pageEl.innerHTML = `
      <div class="ink-container py-5 text-center">
        <div class="paper-card">
          <h2>Page Not Found</h2>
          <a href="/" data-route="/" class="btn btn-primary mt-2">Return Home</a>
        </div>
      </div>
    `;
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
