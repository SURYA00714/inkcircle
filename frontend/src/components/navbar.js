import { getUser, logoutUser } from "../store/auth.js";
import { escapeHtml } from "../utils/html.js";

export function renderNavbar(currentPath, navigate) {
  const user = getUser();
  const isAdmin = user && (user.role === "admin" || user.role === "moderator");

  const link = (path, label) => {
    const active = currentPath === path ? "active" : "";
    return `<a href="${path}" data-route="${path}" class="nav-link ${active}">${label}</a>`;
  };

  return `
    <header class="site-header">
      <div class="container nav-inner">
        <a href="/" data-route="/" class="brand">
          <span>Ink<span class="brand-mark">Circle</span></span>
        </a>
        <button class="nav-toggle" id="nav-toggle-btn" aria-label="Toggle menu">&#9776;</button>
        <nav class="nav-links" id="nav-links-menu">
          ${link("/", "Home")}
          ${link("/explore", "Explore")}
          ${link("/community", "Community")}
          ${link("/features", "Features")}
          ${link("/about", "About")}
          ${
            user
              ? `
            ${link("/dashboard", "Dashboard")}
            ${link("/editor", "Write")}
            ${link("/analytics", "Progress")}
            ${isAdmin ? link("/admin", "Admin") : ""}
          `
              : ""
          }
        </nav>
        <div class="nav-actions">
          ${
            user
              ? `
            <a href="/profile" data-route="/profile" class="nav-link">${escapeHtml(user.name)}</a>
            <button id="nav-logout-btn" class="btn btn-outline btn-sm" type="button">Log out</button>
          `
              : `
            <a href="/login" data-route="/login" class="btn btn-outline btn-sm">Sign in</a>
            <a href="/register" data-route="/register" class="btn btn-primary btn-sm">Join Free</a>
          `
          }
        </div>
      </div>
    </header>
  `;
}

export function bindNavbarEvents(navigate) {
  const toggle = document.getElementById("nav-toggle-btn");
  const menu = document.getElementById("nav-links-menu");
  if (toggle && menu) {
    toggle.addEventListener("click", () => {
      menu.classList.toggle("open");
    });
  }

  const logoutBtn = document.getElementById("nav-logout-btn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
      await logoutUser();
      navigate("/");
    });
  }
}
