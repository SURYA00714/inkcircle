import gsap from "gsap";

const INK_PAGES = [
  // Leaf 0: Front Cover + Inside Front (Dedication)
  {
    front: {
      type: "cover",
      eyebrow: "InkCircle Studio",
      title: "The Craft of Revision",
      subtitle: "An AI-Powered Creative Writing & Peer Feedback Platform",
      footer: "Click to open book",
    },
    back: {
      type: "editorial",
      chapter: "Prologue",
      heading: "One calm room for every draft.",
      body: "Great writing is rarely born in a single pass. InkCircle brings distraction-free drafting, version history, genre-aware AI critique, and peer circles together.",
      pageNumber: "i",
    },
  },
  // Leaf 1: Writing Workspace + AI Critique Diff
  {
    front: {
      type: "editorial",
      chapter: "01 · Studio",
      heading: "Write Stories, Poems & Essays",
      body: "Compose in a three-region Tiptap editor with autosave, DOCX/TXT import, and restorable version snapshots.",
      quote: "“Every saved revision is preserved—never overwritten.”",
      pageNumber: "1",
    },
    back: {
      type: "ai-diff",
      chapter: "02 · AI Critique",
      heading: "Original vs. Suggested",
      original: "She very quietly opened the heavy wooden door.",
      suggested: "She eased the heavy oak door ajar.",
      note: "Tone: Editorial · Voice preserved",
      pageNumber: "2",
    },
  },
  // Leaf 2: Community + Analytics
  {
    front: {
      type: "editorial",
      chapter: "03 · Circle",
      heading: "Thoughtful Peer Critique",
      body: "Publish to the InkCircle anthology, filter by genre, and receive constructive replies, ratings, and bookmarks.",
      quote: "★ 4.9 · Constructive feedback from fellow writers",
      pageNumber: "3",
    },
    back: {
      type: "editorial",
      chapter: "04 · Progress",
      heading: "Track Your Growth",
      body: "Monitor grammar, style, and clarity trends across versions alongside daily and weekly word-count goals.",
      quote: "12,450 words · +14% clarity score",
      pageNumber: "4",
    },
  },
  // Leaf 3: Inside Back + Back Cover
  {
    front: {
      type: "editorial",
      chapter: "Epilogue",
      heading: "Your Voice, Refined.",
      body: "Start a new manuscript, import an existing draft, or explore published works in the community today.",
      pageNumber: "5",
    },
    back: {
      type: "back-cover",
      eyebrow: "InkCircle",
      title: "Begin Your Next Chapter",
      subtitle: "Click to close book",
    },
  },
];

function renderPageFace(data) {
  if (data.type === "cover") {
    return `
      <div class="ib-face-inner ib-cover">
        <div class="ib-cover-frame">
          <div class="ib-cover-eyebrow">${data.eyebrow}</div>
          <h3 class="ib-cover-title font-serif">${data.title}</h3>
          <div class="ib-cover-rule"></div>
          <p class="ib-cover-sub">${data.subtitle}</p>
          <span class="ib-cover-hint">${data.footer} &rarr;</span>
        </div>
      </div>
    `;
  }
  if (data.type === "back-cover") {
    return `
      <div class="ib-face-inner ib-cover ib-back-cover">
        <div class="ib-cover-frame">
          <div class="ib-cover-eyebrow">${data.eyebrow}</div>
          <h3 class="ib-cover-title font-serif">${data.title}</h3>
          <p class="ib-cover-sub">${data.subtitle}</p>
        </div>
      </div>
    `;
  }
  if (data.type === "ai-diff") {
    return `
      <div class="ib-face-inner ib-paper">
        <div class="ib-page-meta">${data.chapter}</div>
        <h4 class="ib-page-heading font-serif">${data.heading}</h4>
        <div class="ib-diff-box ib-diff-orig">
          <span class="ib-diff-label">Original</span>
          <p>${data.original}</p>
        </div>
        <div class="ib-diff-box ib-diff-sugg">
          <span class="ib-diff-label">Suggested</span>
          <p>${data.suggested}</p>
        </div>
        <div class="ib-page-note">${data.note}</div>
        <div class="ib-page-num">${data.pageNumber}</div>
      </div>
    `;
  }
  return `
    <div class="ib-face-inner ib-paper">
      <div class="ib-page-meta">${data.chapter}</div>
      <h4 class="ib-page-heading font-serif">${data.heading}</h4>
      <p class="ib-page-body">${data.body}</p>
      ${data.quote ? `<blockquote class="ib-page-quote font-serif">${data.quote}</blockquote>` : ""}
      <div class="ib-page-num">${data.pageNumber}</div>
    </div>
  `;
}

export function mountInteractiveBook(container) {
  if (!container) return () => {};

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const totalLeaves = INK_PAGES.length;
  let flippedCount = 0;
  let isAnimating = false;

  const getBookWidth = () => {
    const stageW = container.clientWidth || window.innerWidth;
    if (window.innerWidth < 640) {
      return Math.max(132, Math.min(175, Math.floor((stageW - 28) / 2)));
    }
    return Math.min(240, Math.floor((stageW - 40) / 2));
  };
  const getBookHeight = () => Math.round(getBookWidth() * 1.48);

  container.innerHTML = `
    <div class="ib-stage" id="ib-stage" role="button" tabindex="0" aria-label="Interactive flipping book. Click to turn pages.">
      <div class="ib-book" id="ib-book">
        ${INK_PAGES.map(
          (leaf, idx) => `
          <div class="ib-leaf" data-index="${idx}">
            <div class="ib-face ib-face-front">
              ${renderPageFace(leaf.front)}
              <div class="ib-spine-grad ib-spine-left"></div>
            </div>
            <div class="ib-face ib-face-back">
              ${renderPageFace(leaf.back)}
              <div class="ib-spine-grad ib-spine-right"></div>
            </div>
          </div>
        `
        ).join("")}
      </div>
    </div>
    <div class="ib-controls">
      <span class="ib-status" id="ib-status">Cover · Click book to open</span>
    </div>
  `;

  const stageEl = container.querySelector("#ib-stage");
  const bookEl = container.querySelector("#ib-book");
  const statusEl = container.querySelector("#ib-status");
  const leafEls = Array.from(container.querySelectorAll(".ib-leaf"));

  function applyLayout() {
    const w = getBookWidth();
    const h = getBookHeight();
    bookEl.style.width = `${w}px`;
    bookEl.style.height = `${h}px`;

    leafEls.forEach((leaf, index) => {
      const isFlipped = index < flippedCount;
      const isFlipping = index === flippedCount - 1;
      const zOffset = isFlipped ? index * 0.4 : (totalLeaves - index) * 0.4;
      const zIndex = isFlipping ? 100 : isFlipped ? index : totalLeaves - index;
      leaf.style.zIndex = String(zIndex);
      gsap.set(leaf, { z: zOffset });
    });

    if (flippedCount === 0) {
      bookEl.classList.add("is-closed");
      if (statusEl) statusEl.textContent = "Cover · Click book to open";
    } else {
      bookEl.classList.remove("is-closed");
      if (statusEl) {
        statusEl.textContent =
          flippedCount < totalLeaves
            ? `Spread ${flippedCount} of ${totalLeaves - 1} · Click to turn page`
            : "Back cover · Click to close book";
      }
    }
  }

  applyLayout();

  // Subtle pointer tilt (desktop)
  const onPointerMove = (e) => {
    if (reducedMotion || window.innerWidth < 768) return;
    const rect = stageEl.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    gsap.to(bookEl, {
      rotateX: -ny * 5,
      rotateY: nx * 6,
      duration: 0.45,
      ease: "power2.out",
      overwrite: "auto",
    });
  };

  const onPointerLeave = () => {
    gsap.to(bookEl, {
      rotateX: 0,
      rotateY: 0,
      duration: 0.6,
      ease: "power2.out",
      overwrite: "auto",
    });
  };

  async function handleFlip() {
    if (isAnimating) return;
    isAnimating = true;
    const w = getBookWidth();
    const dur = reducedMotion ? 0.01 : 0.7;

    if (flippedCount === 0) {
      gsap.to(bookEl, {
        x: w / 2,
        duration: reducedMotion ? 0.01 : 0.6,
        ease: "power2.inOut",
      });
    }

    if (flippedCount < totalLeaves) {
      const idx = flippedCount;
      flippedCount += 1;
      applyLayout();
      await gsap.to(leafEls[idx], {
        rotateY: -180,
        duration: dur,
        ease: "power2.inOut",
      });
    } else {
      gsap.to(bookEl, {
        x: 0,
        duration: reducedMotion ? 0.01 : 0.8,
        ease: "power2.inOut",
      });
      for (let i = totalLeaves - 1; i >= 0; i--) {
        leafEls[i].style.zIndex = String(100 + (totalLeaves - i));
        gsap.to(leafEls[i], {
          rotateY: 0,
          duration: reducedMotion ? 0.01 : 0.5,
          ease: "power2.inOut",
        });
        if (!reducedMotion) {
          await new Promise((r) => setTimeout(r, 80));
        }
      }
      flippedCount = 0;
      applyLayout();
    }

    isAnimating = false;
  }

  const onKeyDown = (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleFlip();
    }
  };

  const onResize = () => {
    const w = getBookWidth();
    gsap.set(bookEl, { x: flippedCount > 0 ? w / 2 : 0 });
    applyLayout();
  };

  stageEl.addEventListener("click", handleFlip);
  stageEl.addEventListener("keydown", onKeyDown);
  stageEl.addEventListener("mousemove", onPointerMove);
  stageEl.addEventListener("mouseleave", onPointerLeave);
  window.addEventListener("resize", onResize);

  return () => {
    stageEl.removeEventListener("click", handleFlip);
    stageEl.removeEventListener("keydown", onKeyDown);
    stageEl.removeEventListener("mousemove", onPointerMove);
    stageEl.removeEventListener("mouseleave", onPointerLeave);
    window.removeEventListener("resize", onResize);
    gsap.killTweensOf([bookEl, ...leafEls]);
  };
}
