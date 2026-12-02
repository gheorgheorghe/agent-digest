/**
 * Interactive UI controllers for Dr. Olivier Schreiber's Family Engineering Archive:
 *  - Scroll progress bar, Mobile Drawer Nav & Print/PDF button
 *  - Filterable Interactive Timeline
 *  - Compute Scale Comparator (Log bar chart & Spec cards)
 *  - Exhibit Photo Lightbox Gallery & Oral-History Audio Cards
 *  - Colleagues Grid & Filterable Publications Library
 *  - LocalStorage-persisted Dad Archive Checklist
 *  - Interactive "Dad's Notes / Suggest an Edit" Modal with Copy & Email Export
 */

(function () {
  const data = window.ARCHIVE_DATA;

  // 1. Scroll progress indicator
  window.addEventListener("scroll", () => {
    const bar = document.getElementById("scroll-progress");
    const doc = document.documentElement;
    const max = doc.scrollHeight - doc.clientHeight;
    bar.style.width = max > 0 ? `${(doc.scrollTop / max) * 100}%` : "0%";
  });

  // 2. Mobile Nav & Print Button
  function initNavigation() {
    const toggle = document.getElementById("menu-toggle");
    const mobileNav = document.getElementById("mobile-nav");
    if (toggle && mobileNav) {
      toggle.addEventListener("click", () => {
        const isOpen = !mobileNav.hidden;
        mobileNav.hidden = isOpen;
        toggle.setAttribute("aria-expanded", String(!isOpen));
      });
      mobileNav.querySelectorAll("a").forEach((a) => {
        a.addEventListener("click", () => {
          mobileNav.hidden = true;
          toggle.setAttribute("aria-expanded", "false");
        });
      });
    }

    const printBtn = document.getElementById("print-btn");
    if (printBtn) {
      printBtn.addEventListener("click", () => window.print());
    }
  }

  // 3. Interactive Timeline
  let activeEraId = data.timeline[1].id;
  let activeFilter = "all";

  function renderTimeline() {
    const rail = document.getElementById("timeline-rail");
    const filtered = data.timeline.filter(
      (item) => activeFilter === "all" || item.category === activeFilter
    );
    if (!filtered.some((i) => i.id === activeEraId) && filtered.length) {
      activeEraId = filtered[0].id;
    }

    rail.innerHTML = filtered
      .map(
        (item) => `
      <button class="tl-item ${item.id === activeEraId ? "active" : ""}" data-id="${item.id}">
        <div class="tl-year">${item.year}</div>
        <div class="tl-title">${item.title}</div>
        <div class="tl-org">${item.org}</div>
      </button>
    `
      )
      .join("");

    rail.querySelectorAll(".tl-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeEraId = btn.dataset.id;
        renderTimeline();
      });
    });

    const current = data.timeline.find((i) => i.id === activeEraId) || filtered[0];
    const detail = document.getElementById("timeline-detail");
    if (current) {
      detail.innerHTML = `
        <span class="tl-detail-badge">${current.year}</span>
        <h3 style="margin-top: 0;">${current.title}</h3>
        <p style="color: var(--cobalt); font-weight: 600; margin-top: -6px;">${current.org}</p>
        <p>${current.summary}</p>
        <h4>Key Highlights</h4>
        <ul style="padding-left: 18px; color: var(--ink-soft);">
          ${current.highlights.map((h) => `<li style="margin-bottom: 6px;">${h}</li>`).join("")}
        </ul>
        <div class="tl-detail-prompt">
          <strong>Question for Dad:</strong> ${current.prompt}
        </div>
      `;
    }
  }

  document.querySelectorAll("#timeline-filters .filter-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#timeline-filters .filter-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeFilter = btn.dataset.filter;
      renderTimeline();
    });
  });

  // 4. Compute Scale Comparator
  let computeMode = "log";

  function renderCompute() {
    const box = document.getElementById("compute-viz");
    if (computeMode === "log") {
      const logMin = Math.log10(0.2);
      const logMax = Math.log10(25000);
      box.innerHTML = data.computeEras
        .map((c) => {
          const pct = Math.max(8, Math.min(100, ((Math.log10(c.gflops) - logMin) / (logMax - logMin)) * 100));
          return `
          <div class="bar-row">
            <div class="bar-meta">
              <strong>${c.name}</strong>
              <span>${c.label}</span>
            </div>
            <div class="bar-track">
              <div class="bar-fill" style="width: ${pct.toFixed(1)}%; background: ${c.color};"></div>
            </div>
            <div class="bar-sub">${c.role} — ${c.specs}</div>
          </div>
        `;
        })
        .join("");
    } else {
      box.innerHTML = `
        <div class="card-grid two-col">
          ${data.computeEras
            .map(
              (c) => `
            <div class="mini-card" style="border-top: 4px solid ${c.color};">
              <span class="era-pill">${c.role}</span>
              <h4>${c.name}</h4>
              <p style="font-family: var(--font-mono); font-size: 0.85rem; color: var(--cobalt); margin: 4px 0 8px;"><strong>${c.label}</strong></p>
              <p style="font-size: 0.86rem; color: var(--ink-soft); margin: 0;">${c.specs}</p>
            </div>
          `
            )
            .join("")}
        </div>
      `;
    }
  }

  document.querySelectorAll(".scale-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".scale-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      computeMode = btn.dataset.scale;
      renderCompute();
    });
  });

  // 5. Exhibit Photo Lightbox Gallery
  function openLightbox(src, title, caption) {
    const modal = document.getElementById("lightbox-modal");
    document.getElementById("lightbox-img").src = src;
    document.getElementById("lightbox-img").alt = title;
    document.getElementById("lightbox-title").textContent = title;
    document.getElementById("lightbox-caption").textContent = caption || "";
    modal.hidden = false;
  }

  function renderGallery() {
    const grid = document.getElementById("gallery-grid");
    if (!grid) return;
    grid.innerHTML = data.gallery
      .map((item, idx) => {
        if (item.type === "image") {
          return `
            <article class="gallery-card">
              <div class="gallery-thumb" data-gidx="${idx}" role="button" tabindex="0" aria-label="Zoom ${item.title}">
                <img src="${item.src}" alt="${item.title}" loading="lazy" />
              </div>
              <div class="gallery-body">
                <span class="era-pill">${item.era}</span>
                <h4>${item.title}</h4>
                <p>${item.caption}</p>
              </div>
            </article>
          `;
        }
        return `
          <article class="gallery-card">
            <div class="gallery-slot-thumb">
              <span aria-hidden="true">&#128247;</span>
              <small>${item.era}</small>
            </div>
            <div class="gallery-body">
              <h4>${item.title}</h4>
              <p>${item.caption}</p>
            </div>
          </article>
        `;
      })
      .join("");

    grid.querySelectorAll(".gallery-thumb").forEach((el) => {
      const open = () => {
        const item = data.gallery[Number(el.dataset.gidx)];
        openLightbox(item.src, item.title, item.caption);
      };
      el.addEventListener("click", open);
      el.addEventListener("keydown", (e) => { if (e.key === "Enter") open(); });
    });

    // Also allow clicking feature figures (like Fig. 2) to zoom
    document.querySelectorAll(".clickable-figure").forEach((fig) => {
      fig.addEventListener("click", () => {
        const cap = fig.querySelector("figcaption");
        openLightbox(fig.dataset.lightboxSrc, fig.dataset.lightboxTitle, cap ? cap.textContent : "");
      });
    });

    const modal = document.getElementById("lightbox-modal");
    document.getElementById("lightbox-close").addEventListener("click", () => { modal.hidden = true; });
    modal.addEventListener("click", (e) => { if (e.target === modal) modal.hidden = true; });
  }

  // 6. Oral History Audio Quote Cards
  function renderAudioStories() {
    const grid = document.getElementById("audio-grid");
    if (!grid) return;
    grid.innerHTML = data.audioStories
      .map((a) => `
        <article class="audio-card">
          <span class="era-pill">${a.era}</span>
          <h4 style="margin: 0;">${a.title}</h4>
          <p class="audio-prompt">${a.prompt}</p>
          ${
            a.audioSrc
              ? `<audio controls preload="none" src="${a.audioSrc}"></audio>`
              : `<div class="audio-placeholder"><span>&#127908; Voice memo slot</span><span>${a.duration}</span></div>`
          }
        </article>
      `)
      .join("");
  }

  // 7. Colleagues Grid
  function renderColleagues() {
    const grid = document.getElementById("colleagues-grid");
    grid.innerHTML = data.colleagues
      .map(
        (c) => `
      <article class="colleague-card">
        <span class="rel-badge ${c.relation === "direct" ? "rel-direct" : "rel-overlap"}">
          ${c.relationLabel}
        </span>
        <h4>${c.name}</h4>
        <div class="colleague-role">${c.role}</div>
        <p>${c.bio}</p>
      </article>
    `
      )
      .join("");
  }

  // 8. Filterable Publications Library
  let pubFilter = "all";
  function renderPublications() {
    const list = document.getElementById("pub-list");
    const items = data.publications.filter((p) => pubFilter === "all" || p.tag === pubFilter);
    list.innerHTML = items
      .map(
        (p) => `
      <article class="pub-item">
        <div class="pub-year">${p.year}</div>
        <div>
          <div class="pub-title">${p.title}</div>
          <div class="pub-venue">${p.venue}</div>
          <p class="pub-desc">${p.desc}</p>
        </div>
      </article>
    `
      )
      .join("");
  }

  document.querySelectorAll("#pub-filters .filter-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#pub-filters .filter-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      pubFilter = btn.dataset.pub;
      renderPublications();
    });
  });

  // 9. LocalStorage-persisted Dad Archive Checklist
  const CHECK_KEY = "olivier_schreiber_archive_checklist_v1";
  let checkedState = {};
  try { checkedState = JSON.parse(localStorage.getItem(CHECK_KEY) || "{}"); } catch (_) {}

  function renderChecklist() {
    const box = document.getElementById("checklist-items");
    const doneCount = data.checklist.filter((c) => checkedState[c.id]).length;
    document.getElementById("check-count").textContent = `${doneCount} / ${data.checklist.length}`;

    box.innerHTML = data.checklist
      .map(
        (c) => `
      <label class="check-row ${checkedState[c.id] ? "done" : ""}">
        <input type="checkbox" data-id="${c.id}" ${checkedState[c.id] ? "checked" : ""} />
        <div>
          <span class="check-title">${c.title}</span>
          <span class="check-note">${c.note}</span>
        </div>
      </label>
    `
      )
      .join("");

    box.querySelectorAll("input[type='checkbox']").forEach((inp) => {
      inp.addEventListener("change", () => {
        checkedState[inp.dataset.id] = inp.checked;
        try { localStorage.setItem(CHECK_KEY, JSON.stringify(checkedState)); } catch (_) {}
        renderChecklist();
      });
    });
  }

  // 10. Interactive "Dad's Notes / Suggest an Edit" Modal & Export
  const NOTES_KEY = "olivier_schreiber_dad_notes_v1";
  let savedNotes = [];
  try { savedNotes = JSON.parse(localStorage.getItem(NOTES_KEY) || "[]"); } catch (_) {}

  function escapeHtml(str) {
    return str.replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  }

  function formatNotesMarkdown() {
    if (!savedNotes.length) return "No notes added yet.";
    const lines = ["Dad's Notes & Corrections — Olivier Schreiber Archive", "=".repeat(52), ""];
    savedNotes.forEach((n, idx) => {
      lines.push(`${idx + 1}. [${n.chapter}] (${n.date})`);
      lines.push(`   ${n.text}`);
      lines.push("");
    });
    return lines.join("\n");
  }

  function renderNotes() {
    const list = document.getElementById("saved-notes-list");
    document.getElementById("notes-badge").textContent = String(savedNotes.length);
    document.getElementById("saved-notes-count").textContent = String(savedNotes.length);

    if (!savedNotes.length) {
      list.innerHTML = `<p style="font-size: 0.86rem; color: var(--muted); margin: 4px 0;">No notes saved yet. Add a date correction, story, or NDA note above—it saves right in your browser until you copy or email them back.</p>`;
      return;
    }

    list.innerHTML = savedNotes
      .map(
        (n, idx) => `
      <div class="saved-note-item">
        <div class="saved-note-top">
          <span>${escapeHtml(n.chapter)} &bull; ${escapeHtml(n.date)}</span>
          <button type="button" class="saved-note-del" data-idx="${idx}">Remove</button>
        </div>
        <p>${escapeHtml(n.text)}</p>
      </div>
    `
      )
      .join("");

    list.querySelectorAll(".saved-note-del").forEach((btn) => {
      btn.addEventListener("click", () => {
        savedNotes.splice(Number(btn.dataset.idx), 1);
        try { localStorage.setItem(NOTES_KEY, JSON.stringify(savedNotes)); } catch (_) {}
        renderNotes();
      });
    });
  }

  function initNotesModal() {
    const modal = document.getElementById("notes-modal");
    const chapterSelect = document.getElementById("note-chapter");
    const noteText = document.getElementById("note-text");

    function openNotes(chapter) {
      if (chapter) {
        for (const opt of chapterSelect.options) {
          if (opt.value === chapter || opt.text === chapter) {
            chapterSelect.value = opt.value;
            break;
          }
        }
      }
      modal.hidden = false;
      noteText.focus();
    }

    document.getElementById("open-notes-btn").addEventListener("click", () => openNotes());
    document.querySelectorAll(".memory-trigger").forEach((btn) => {
      btn.addEventListener("click", () => openNotes(btn.dataset.chapter));
    });
    document.getElementById("notes-close").addEventListener("click", () => { modal.hidden = true; });
    modal.addEventListener("click", (e) => { if (e.target === modal) modal.hidden = true; });

    document.getElementById("note-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const text = noteText.value.trim();
      if (!text) return;
      savedNotes.unshift({
        chapter: chapterSelect.value,
        text,
        date: new Date().toLocaleDateString()
      });
      try { localStorage.setItem(NOTES_KEY, JSON.stringify(savedNotes)); } catch (_) {}
      noteText.value = "";
      renderNotes();
    });

    const copyBtn = document.getElementById("copy-notes-btn");
    copyBtn.addEventListener("click", async () => {
      const md = formatNotesMarkdown();
      try {
        await navigator.clipboard.writeText(md);
        copyBtn.textContent = "Copied!";
        setTimeout(() => { copyBtn.textContent = "Copy All Notes"; }, 1800);
      } catch (_) {
        window.prompt("Copy these notes:", md);
      }
    });

    document.getElementById("email-notes-btn").addEventListener("click", () => {
      const subject = encodeURIComponent("My Notes & Memories — Olivier Schreiber Archive");
      const body = encodeURIComponent(formatNotesMarkdown());
      const to = encodeURIComponent(data.ownerEmail || "");
      window.location.href = `mailto:${to}?subject=${subject}&body=${body}`;
    });

    // Global Escape key closes any open modal
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        modal.hidden = true;
        document.getElementById("lightbox-modal").hidden = true;
      }
    });

    renderNotes();
  }

  window.addEventListener("DOMContentLoaded", () => {
    initNavigation();
    renderTimeline();
    renderCompute();
    renderGallery();
    renderAudioStories();
    renderColleagues();
    renderPublications();
    renderChecklist();
    initNotesModal();
  });
})();
