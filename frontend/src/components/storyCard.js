import { escapeHtml } from "../utils/html.js";

export function renderStoryCard(w, extraClass = "") {
  return `
    <article class="card h-100 ${extraClass}">
      <div class="card-body d-flex flex-column justify-content-between">
        <div>
          <div class="d-flex justify-content-between align-items-center mb-2">
            <span class="badge bg-purple-lt">${escapeHtml(w.writing_type)}</span>
            <span class="text-muted small">${escapeHtml(w.genre)}</span>
          </div>
          <h3 class="font-serif mb-1" style="font-size:1.5rem;">
            <a href="/story/${w.id}" data-route="/story/${w.id}">${escapeHtml(w.title)}</a>
          </h3>
          <div class="text-muted small mb-2">
            By <a href="/author/${w.user_id}" data-route="/author/${w.user_id}" style="text-decoration:underline;">${escapeHtml(w.author_name || "Writer")}</a>
            &middot; ${w.word_count || 0} words
          </div>
          <p class="text-muted small mb-3">${escapeHtml(w.excerpt || "")}</p>
        </div>
        <div class="d-flex justify-content-between align-items-center pt-2 border-top small text-muted">
          <span>&#9733; ${w.avg_rating || "—"} (${w.rating_count || 0}) &middot; &#9829; ${w.likes_count || 0}</span>
          <a href="/story/${w.id}" data-route="/story/${w.id}" class="btn btn-outline-secondary btn-sm">Read</a>
        </div>
      </div>
    </article>
  `;
}
