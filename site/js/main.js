(() => {
  const app = document.getElementById("app");
  const yearEl = document.getElementById("year");
  yearEl.textContent = new Date().getFullYear();

  const CATEGORY_LABELS = {
    lookbook: "Collections",
    show: "Fashion Shows",
    process: "Process",
    tech: "Tech Packs",
  };
  const CATEGORY_ORDER = ["lookbook", "show", "process", "tech"];
  const CATEGORY_TAG = {
    lookbook: "Lookbook",
    show: "Show",
    process: "Process",
    tech: "Tech Pack",
  };

  let collections = [];
  let pendingScrollCategory = null;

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
    document.body.style.overflow = "hidden";
  }

  function closeLightbox() {
    lightbox.hidden = true;
    lightboxStage.innerHTML = "";
    document.body.style.overflow = "";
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
  document.addEventListener("keydown", (e) => {
    if (lightbox.hidden) return;
    if (e.key === "Escape") closeLightbox();
    if (e.key === "ArrowLeft") stepLightbox(-1);
    if (e.key === "ArrowRight") stepLightbox(1);
  });

  // ---------- Rendering helpers ----------
  function tileEl(col) {
    const a = document.createElement("a");
    a.className = "tile";
    a.href = `#/collection/${col.slug}`;
    a.innerHTML = `
      <span class="tag">${CATEGORY_TAG[col.category] || ""}</span>
      ${col.cover ? `<img src="${col.cover}" alt="${col.title}" loading="lazy" />` : ""}
      <span class="tile-caption">
        <span class="title">${col.title}</span>
        <span class="count">${col.items.length} piece${col.items.length === 1 ? "" : "s"}</span>
      </span>
    `;
    return a;
  }

  function mediaItemEl(item, idx, itemsForLightbox) {
    const div = document.createElement("div");
    div.className = "media-item";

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

  // ---------- Views ----------
  function renderHome() {
    app.innerHTML = "";

    const hero = document.createElement("section");
    hero.className = "hero";
    hero.innerHTML = `
      <h1>Chris Garber</h1>
      <p>Designer &amp; maker. Collections, runway shows, and the process behind them.</p>
    `;
    app.appendChild(hero);

    for (const cat of CATEGORY_ORDER) {
      const cols = collections.filter((c) => c.category === cat);
      if (!cols.length) continue;

      const heading = document.createElement("div");
      heading.className = "section-heading";
      heading.id = `sec-${cat}`;
      heading.innerHTML = `<h2>${CATEGORY_LABELS[cat]}</h2><span class="rule"></span>`;
      app.appendChild(heading);

      const grid = document.createElement("div");
      grid.className = "grid";
      cols.forEach((c) => grid.appendChild(tileEl(c)));
      app.appendChild(grid);
    }

    if (pendingScrollCategory) {
      const target = document.getElementById(`sec-${pendingScrollCategory}`);
      pendingScrollCategory = null;
      if (target) requestAnimationFrame(() => target.scrollIntoView({ behavior: "smooth", block: "start" }));
    } else {
      window.scrollTo(0, 0);
    }
    setActiveNav(null);
  }

  function renderCollection(slug) {
    const col = collections.find((c) => c.slug === slug);
    if (!col) {
      app.innerHTML = `<p style="padding:3rem 0;">Collection not found. <a href="#/">Go back</a>.</p>`;
      return;
    }
    app.innerHTML = "";

    const header = document.createElement("div");
    header.className = "collection-header";
    header.innerHTML = `
      <a class="back-link" href="#/">&larr; All work</a>
      <h1>${col.title}</h1>
      <p>${col.blurb || ""}</p>
    `;
    app.appendChild(header);

    const grid = document.createElement("div");
    grid.className = "media-grid";
    col.items.forEach((item, idx) => grid.appendChild(mediaItemEl(item, idx, col.items)));
    app.appendChild(grid);

    window.scrollTo(0, 0);
    setActiveNav(col.category);
  }

  function setActiveNav(cat) {
    document.querySelectorAll(".site-nav a").forEach((a) => {
      a.classList.toggle("active", a.dataset.nav === cat);
    });
  }

  // ---------- Router ----------
  function route() {
    const hash = location.hash || "#/";
    const collectionMatch = hash.match(/^#\/collection\/([\w-]+)/);
    if (collectionMatch) {
      renderCollection(collectionMatch[1]);
    } else {
      renderHome();
    }
  }

  window.addEventListener("hashchange", route);

  document.querySelectorAll(".site-nav a[data-nav]").forEach((a) => {
    a.addEventListener("click", (e) => {
      e.preventDefault();
      pendingScrollCategory = a.dataset.nav;
      if ((location.hash || "#/") === "#/") {
        route();
      } else {
        location.hash = "#/";
      }
    });
  });

  fetch("data/collections.json")
    .then((r) => r.json())
    .then((data) => {
      collections = data;
      route();
    })
    .catch((err) => {
      app.innerHTML = `<p style="padding:3rem 0;color:#f88;">Couldn't load collections.json — are you running this from a local server (not file://)? ${err}</p>`;
    });
})();
