(() => {
  const timelineEl = document.getElementById("timeline");
  const currentYearEl = document.getElementById("current-year");
  const yearDots = document.getElementById("year-dots");
  const prevBtn = document.getElementById("year-prev");
  const nextBtn = document.getElementById("year-next");
  const wordmarkLink = document.getElementById("wordmark-link");

  const CATEGORY_TAG = {
    lookbook: "Lookbook",
    show: "Show",
    process: "Process",
    tech: "Tech Pack",
  };

  let years = []; // [{year, items, collections}]
  let panels = []; // DOM refs aligned with years

  // ---------- Lightbox ----------
  const lightbox = document.getElementById("lightbox");
  const lightboxStage = lightbox.querySelector(".lightbox-stage");
  let lbItems = [];
  let lbIndex = 0;

  function renderLightboxItem() {
    const item = lbItems[lbIndex];
    lightboxStage.innerHTML = "";
    if (item.type === "video") {
      const v = document.createElement("video");
      v.src = item.clip;
      v.controls = true;
      v.autoplay = true;
      v.loop = true;
      v.playsInline = true;
      lightboxStage.appendChild(v);
    } else {
      const img = document.createElement("img");
      img.src = item.full;
      img.alt = item.alt || "";
      lightboxStage.appendChild(img);
    }
  }

  function openLightbox(items, index) {
    lbItems = items;
    lbIndex = index;
    renderLightboxItem();
    lightbox.hidden = false;
  }

  function closeLightbox() {
    lightbox.hidden = true;
    lightboxStage.innerHTML = "";
  }

  function stepLightbox(delta) {
    lbIndex = (lbIndex + delta + lbItems.length) % lbItems.length;
    renderLightboxItem();
  }

  lightbox.querySelector(".lightbox-close").addEventListener("click", closeLightbox);
  lightbox.querySelector(".lightbox-prev").addEventListener("click", () => stepLightbox(-1));
  lightbox.querySelector(".lightbox-next").addEventListener("click", () => stepLightbox(1));
  lightbox.addEventListener("click", (e) => {
    if (e.target === lightbox) closeLightbox();
  });

  // ---------- Bento sizing ----------
  // A repeating cadence of tile sizes so each collection reads as a mix of a
  // few big anchor shots among smaller supporting ones, not a uniform grid.
  const SIZE_PATTERN = ["lg", "sm", "sm", "wide", "sm", "tall", "sm", "sm", "lg", "sm", "sm", "wide", "sm"];

  function hashOffset(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) % SIZE_PATTERN.length;
    return h;
  }

  function sizeClassFor(index, offset) {
    const size = SIZE_PATTERN[(index + offset) % SIZE_PATTERN.length];
    return size === "sm" ? "" : `size-${size}`;
  }

  // ---------- Media tile ----------
  function mediaItemEl(item, idx, itemsForLightbox, sizeClass) {
    const div = document.createElement("div");
    div.className = sizeClass ? `media-item ${sizeClass}` : "media-item";

    if (item.type === "video") {
      const v = document.createElement("video");
      v.src = item.clip;
      v.poster = item.poster;
      v.muted = true;
      v.loop = true;
      v.autoplay = true;
      v.playsInline = true;
      div.appendChild(v);
      const badge = document.createElement("span");
      badge.className = "play-badge";
      badge.textContent = "▶";
      div.appendChild(badge);
    } else {
      const img = document.createElement("img");
      img.src = item.thumb;
      img.alt = item.alt || "";
      img.loading = "lazy";
      div.appendChild(img);
      if (item.type === "pdf" && item.file) {
        const link = document.createElement("a");
        link.className = "pdf-dl";
        link.href = item.file;
        link.textContent = "Download PDF";
        link.setAttribute("download", "");
        link.addEventListener("click", (e) => e.stopPropagation());
        div.appendChild(link);
      }
    }

    div.addEventListener("click", () => openLightbox(itemsForLightbox, idx));
    return div;
  }

  // ---------- Build a year panel ----------
  function buildYearPanel(yearData) {
    const section = document.createElement("section");
    section.className = "year-panel";
    section.dataset.year = yearData.year;

    const headingRow = document.createElement("div");
    headingRow.className = "year-heading-row";
    const pieceCount = yearData.items.length;
    headingRow.innerHTML = `
      <h1>${yearData.year}</h1>
      <span class="year-meta">${pieceCount} piece${pieceCount === 1 ? "" : "s"} &middot; ${yearData.collections.join(", ")}</span>
    `;
    section.appendChild(headingRow);

    // group consecutive items by collection (already pre-grouped in the manifest)
    const groups = [];
    for (const item of yearData.items) {
      const last = groups[groups.length - 1];
      if (last && last.collectionSlug === item.collectionSlug) {
        last.items.push(item);
      } else {
        groups.push({ collectionSlug: item.collectionSlug, collectionTitle: item.collectionTitle, category: item.category, items: [item] });
      }
    }

    for (const group of groups) {
      const block = document.createElement("div");
      block.className = "collection-block";

      const heading = document.createElement("div");
      heading.className = "collection-block-heading";
      heading.innerHTML = `
        <h2>${group.collectionTitle}</h2>
        <span class="rule"></span>
        <span class="tag">${CATEGORY_TAG[group.category] || ""}</span>
      `;
      block.appendChild(heading);

      const grid = document.createElement("div");
      grid.className = "media-grid";
      const offset = hashOffset(group.collectionSlug);
      group.items.forEach((item, i) => {
        const globalIdx = yearData.items.indexOf(item);
        grid.appendChild(mediaItemEl(item, globalIdx, yearData.items, sizeClassFor(i, offset)));
      });
      block.appendChild(grid);

      section.appendChild(block);
    }

    return section;
  }

  // ---------- Year navigation chrome ----------
  function goToPanelIndex(idx) {
    if (idx < 0 || idx >= panels.length) return;
    panels[idx].scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" });
  }

  function currentPanelIndex() {
    const scrollLeft = timelineEl.scrollLeft;
    const width = timelineEl.clientWidth || 1;
    return Math.round(scrollLeft / width);
  }

  function updateChrome() {
    const idx = Math.min(Math.max(currentPanelIndex(), 0), years.length - 1);
    const y = years[idx];
    if (y) currentYearEl.textContent = y.year;
    yearDots.querySelectorAll("button").forEach((b, i) => b.classList.toggle("active", i === idx));
    prevBtn.disabled = idx <= 0;
    nextBtn.disabled = idx >= years.length - 1;
  }

  function buildChrome() {
    yearDots.innerHTML = "";
    years.forEach((y, i) => {
      const btn = document.createElement("button");
      btn.textContent = y.year;
      btn.addEventListener("click", () => goToPanelIndex(i));
      yearDots.appendChild(btn);
    });
    prevBtn.addEventListener("click", () => goToPanelIndex(currentPanelIndex() - 1));
    nextBtn.addEventListener("click", () => goToPanelIndex(currentPanelIndex() + 1));
    wordmarkLink.addEventListener("click", (e) => {
      e.preventDefault();
      goToPanelIndex(0);
    });
  }

  document.addEventListener("keydown", (e) => {
    if (!lightbox.hidden) {
      if (e.key === "Escape") closeLightbox();
      if (e.key === "ArrowLeft") stepLightbox(-1);
      if (e.key === "ArrowRight") stepLightbox(1);
      return;
    }
    if (e.key === "ArrowLeft") goToPanelIndex(currentPanelIndex() - 1);
    if (e.key === "ArrowRight") goToPanelIndex(currentPanelIndex() + 1);
  });

  let scrollTicking = false;
  timelineEl.addEventListener("scroll", () => {
    if (scrollTicking) return;
    scrollTicking = true;
    requestAnimationFrame(() => {
      updateChrome();
      scrollTicking = false;
    });
  });

  fetch("data/timeline.json")
    .then((r) => r.json())
    .then((data) => {
      years = data;
      timelineEl.innerHTML = "";
      panels = years.map((y) => {
        const panel = buildYearPanel(y);
        timelineEl.appendChild(panel);
        return panel;
      });
      buildChrome();
      updateChrome();
    })
    .catch((err) => {
      timelineEl.innerHTML = `<p style="padding:6rem 2rem;color:#f88;">Couldn't load timeline.json — are you running this from a local server (not file://)? ${err}</p>`;
    });
})();
