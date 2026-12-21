import DOMPurify from "dompurify";

export function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function sanitizeHtml(dirtyHtml) {
  return DOMPurify.sanitize(dirtyHtml || "", {
    ALLOWED_TAGS: [
      "p",
      "br",
      "strong",
      "em",
      "u",
      "h1",
      "h2",
      "h3",
      "blockquote",
      "ul",
      "ol",
      "li",
      "a",
      "span",
    ],
    ALLOWED_ATTR: ["href", "target", "rel", "style"],
  });
}

let toastRoot = null;

export function showToast(message, type = "info") {
  if (!toastRoot) {
    toastRoot = document.createElement("div");
    toastRoot.className = "toast-container";
    document.body.appendChild(toastRoot);
  }
  const el = document.createElement("div");
  el.className = `ink-toast ${type}`;
  el.textContent = message;
  toastRoot.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 3600);
}

export function showConfirmModal({ title, body, confirmLabel = "Confirm", onConfirm }) {
  const backdrop = document.createElement("div");
  backdrop.className = "modal modal-blur fade show";
  backdrop.style.display = "block";
  backdrop.style.background = "rgba(30, 29, 36, 0.45)";
  backdrop.innerHTML = `
    <div class="modal-dialog modal-sm modal-dialog-centered" role="document">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title">${escapeHtml(title)}</h5>
          <button type="button" class="btn-close" aria-label="Close"></button>
        </div>
        <div class="modal-body">${escapeHtml(body)}</div>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline-secondary btn-sm modal-cancel">Cancel</button>
          <button type="button" class="btn btn-primary btn-sm modal-confirm">${escapeHtml(confirmLabel)}</button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(backdrop);

  const close = () => backdrop.remove();
  backdrop.querySelector(".btn-close").addEventListener("click", close);
  backdrop.querySelector(".modal-cancel").addEventListener("click", close);
  backdrop.querySelector(".modal-confirm").addEventListener("click", async () => {
    await onConfirm();
    close();
  });
}
