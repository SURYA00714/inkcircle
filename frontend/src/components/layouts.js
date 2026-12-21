import { getUser, logoutUser } from "../store/auth.js";
import { escapeHtml } from "../utils/html.js";

export function renderPublicShell(currentPath, bodyHtml) {
  const user = getUser();
  const navLink = (path, label) => {
    const active = currentPath === path ? "active" : "";
    return `<a href="${path}" data-route="${path}" class="editorial-link ${active}">${label}</a>`;
  };

  return `
    <header class="editorial-header">
      <div class="ink-container editorial-nav-inner">
        <a href="/" data-route="/" class="ink-brand">
          Ink<span class="ink-brand-accent">Circle</span>
        </a>
        <button class="editorial-toggle" id="public-nav-toggle" aria-label="Toggle navigation">&#9776;</button>
        <nav class="editorial-links" id="public-nav-links">
          ${navLink("/", "Home")}
          ${navLink("/explore", "Explore")}
          ${navLink("/community", "Community")}
          ${navLink("/features", "Features")}
          ${navLink("/about", "About")}
          ${user ? navLink("/dashboard", "Studio") : ""}
        </nav>
        <div style="display:flex;gap:0.65rem;align-items:center;">
          ${
            user
              ? `
            <a href="/dashboard" data-route="/dashboard" class="btn btn-primary btn-sm">Open Studio</a>
            <button id="public-logout-btn" class="btn btn-outline-secondary btn-sm" type="button">Log out</button>
          `
              : `
            <a href="/login" data-route="/login" class="btn btn-outline-secondary btn-sm">Sign in</a>
            <a href="/register" data-route="/register" class="btn btn-primary btn-sm">Start Writing</a>
          `
          }
        </div>
      </div>
    </header>
    <main id="page-content">${bodyHtml}</main>
    <footer class="editorial-footer">
      <div class="ink-container">
        <div class="row g-4">
          <div class="col-md-5">
            <div class="ink-brand" style="font-size:1.5rem;margin-bottom:0.5rem;">
              Ink<span class="ink-brand-accent">Circle</span>
            </div>
            <p style="max-width:38ch;margin-bottom:0;">
              A literary studio and peer-critique circle designed for writers who care about craft, clarity, and authentic voice.
            </p>
          </div>
          <div class="col-6 col-md-3">
            <div class="eyebrow">Publication</div>
            <ul class="list-unstyled" style="line-height:2;">
              <li><a href="/explore" data-route="/explore">Explore Works</a></li>
              <li><a href="/community" data-route="/community">Community Circle</a></li>
              <li><a href="/features" data-route="/features">Capabilities</a></li>
              <li><a href="/about" data-route="/about">Editorial Manifesto</a></li>
            </ul>
          </div>
          <div class="col-6 col-md-4">
            <div class="eyebrow">Studio</div>
            <ul class="list-unstyled" style="line-height:2;">
              <li><a href="/editor" data-route="/editor">Writing Editor</a></li>
              <li><a href="/dashboard" data-route="/dashboard">Manuscripts &amp; Import</a></li>
              <li><a href="/analytics" data-route="/analytics">Progress Analytics</a></li>
              <li><a href="/register" data-route="/register">Create Writer Account</a></li>
            </ul>
          </div>
        </div>
        <div style="border-top:1px solid var(--border-hairline);margin-top:2rem;padding-top:1.25rem;display:flex;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;">
          <span>&copy; ${new Date().getFullYear()} InkCircle Literary Platform</span>
          <span>Flask &middot; Neon PostgreSQL &middot; Vite &middot; Tabler &middot; Tiptap &middot; Three.js</span>
        </div>
      </div>
    </footer>
  `;
}

export function bindPublicShellEvents(navigate) {
  const toggle = document.getElementById("public-nav-toggle");
  const menu = document.getElementById("public-nav-links");
  if (toggle && menu) {
    toggle.addEventListener("click", () => menu.classList.toggle("open"));
  }
  const logoutBtn = document.getElementById("public-logout-btn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
      await logoutUser();
      navigate("/");
    });
  }
}

export function renderAppShell(currentPath, pageTitle, bodyHtml) {
  const user = getUser();
  const isAdmin = user && (user.role === "admin" || user.role === "moderator");

  const sideItem = (path, label) => {
    const active = currentPath === path || (path !== "/dashboard" && currentPath.startsWith(path)) ? "active" : "";
    return `
      <li class="nav-item">
        <a class="nav-link ${active}" href="${path}" data-route="${path}">
          <span class="nav-link-title">${label}</span>
        </a>
      </li>
    `;
  };

  return `
    <div class="page">
      <aside class="navbar navbar-vertical navbar-expand-lg ink-sidebar">
        <div class="container-fluid">
          <button class="navbar-toggler" type="button" id="app-sidebar-toggle" aria-label="Toggle sidebar">
            <span class="navbar-toggler-icon"></span>
          </button>
          <h1 class="navbar-brand navbar-brand-autodark py-3">
            <a href="/" data-route="/" class="ink-brand" style="font-size:1.55rem;">
              Ink<span class="ink-brand-accent">Circle</span>
            </a>
          </h1>
          <div class="collapse navbar-collapse" id="app-sidebar-menu">
            <ul class="navbar-nav pt-lg-2">
              ${sideItem("/dashboard", "Studio Dashboard")}
              ${sideItem("/editor", "Writing Editor")}
              ${sideItem("/analytics", "Progress Analytics")}
              ${sideItem("/explore", "Community Feed")}
              ${sideItem("/profile", "Profile & Settings")}
              ${isAdmin ? sideItem("/admin", "Admin & Moderation") : ""}
            </ul>
            <div class="mt-auto p-3 border-top" style="border-color:var(--border-hairline)!important;">
              <div class="small fw-semibold">${escapeHtml(user?.name || "Writer")}</div>
              <div class="text-muted small mb-2">${escapeHtml(user?.role || "writer")}</div>
              <button id="app-logout-btn" class="btn btn-outline-secondary btn-sm w-100" type="button">Log out</button>
            </div>
          </div>
        </div>
      </aside>
      <div class="page-wrapper">
        <header class="navbar navbar-expand-md d-print-none" style="background:var(--bg-ivory);border-bottom:1px solid var(--border-hairline);">
          <div class="container-xl">
            <div class="page-pretitle">InkCircle Studio</div>
            <h2 class="page-title font-serif" style="font-size:1.55rem;">${escapeHtml(pageTitle)}</h2>
            <div class="ms-auto d-flex gap-2">
              <a href="/editor" data-route="/editor" class="btn btn-primary btn-sm">+ New Writing</a>
              <a href="/" data-route="/" class="btn btn-outline-secondary btn-sm">Public Site</a>
            </div>
          </div>
        </header>
        <div class="page-body">
          <div class="container-xl" id="page-content">
            ${bodyHtml}
          </div>
        </div>
      </div>
    </div>
  `;
}

export function bindAppShellEvents(navigate) {
  const toggle = document.getElementById("app-sidebar-toggle");
  const menu = document.getElementById("app-sidebar-menu");
  if (toggle && menu) {
    toggle.addEventListener("click", () => {
      menu.classList.toggle("show");
    });
  }
  const logoutBtn = document.getElementById("app-logout-btn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
      await logoutUser();
      navigate("/");
    });
  }
}
