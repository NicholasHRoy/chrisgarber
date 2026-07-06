(() => {
  const app = document.getElementById("app");
  const NUM_TILES = 30;

  let allItems = []; // flat, sorted chronologically (oldest first) by the build script
  // Index into allItems currently visible on each wall tile, so tiles can avoid
  // picking something already showing elsewhere on the wall.
  let visibleIndexByTile = [];

  // ---------- Bento sizing (shared by the wall + the story page) ----------
  const SIZE_PATTERN = ["lg", "sm", "sm", "wide", "sm", "tall", "sm", "sm", "lg", "sm", "sm", "wide", "sm"];

  function hashOffset(str) {
    let h = 0;
    for (let i = 0; i < String(str).length; i++) h = (h * 31 + String(str).charCodeAt(i)) % SIZE_PATTERN.length;
    return h;
  }

  function sizeClassFor(index, offset) {
    const size = SIZE_PATTERN[(index + offset) % SIZE_PATTERN.length];
    return size === "sm" ? "" : `size-${size}`;
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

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
  document.addEventListener("keydown", (e) => {
    if (lightbox.hidden) return;
    if (e.key === "Escape") closeLightbox();
    if (e.key === "ArrowLeft") stepLightbox(-1);
    if (e.key === "ArrowRight") stepLightbox(1);
  });

  // ---------- Static tile (used on the story page) ----------
  function fillMediaFace(faceEl, item) {
    faceEl.innerHTML = "";
    if (item.type === "video") {
      const v = document.createElement("video");
      v.src = item.clip;
      v.poster = item.poster;
      v.muted = true;
      v.loop = true;
      v.autoplay = true;
      v.playsInline = true;
      faceEl.appendChild(v);
      const badge = document.createElement("span");
      badge.className = "play-badge";
      badge.textContent = "▶";
      faceEl.appendChild(badge);
    } else {
      const img = document.createElement("img");
      img.src = item.thumb;
      img.alt = item.alt || "";
      img.loading = "lazy";
      faceEl.appendChild(img);
      if (item.type === "pdf" && item.file) {
        const link = document.createElement("a");
        link.className = "pdf-dl";
        link.href = item.file;
        link.textContent = "Download PDF";
        link.setAttribute("download", "");
        link.addEventListener("click", (e) => e.stopPropagation());
        faceEl.appendChild(link);
      }
    }
  }

  function mediaItemEl(item, idx, itemsForLightbox, sizeClass) {
    const div = document.createElement("div");
    div.className = sizeClass ? `media-item ${sizeClass}` : "media-item";
    fillMediaFace(div, item);
    const cap = document.createElement("span");
    cap.className = "item-caption";
    cap.textContent = item.collectionTitle;
    div.appendChild(cap);
    div.addEventListener("click", () => openLightbox(itemsForLightbox, idx));
    return div;
  }

  // ---------- The Wall: bento grid of tiles that flip their own content ---------
  function buildFlipTile(tileIndex) {
    const axis = Math.random() < 0.5 ? "flip-x" : "flip-y";
    const sizeClass = sizeClassFor(tileIndex, 0);
    const tile = document.createElement("div");
    tile.className = `flip-tile ${axis}${sizeClass ? " " + sizeClass : ""}`;

    const inner = document.createElement("div");
    inner.className = "flip-inner";
    const front = document.createElement("div");
    front.className = "flip-face flip-face-front";
    const back = document.createElement("div");
    back.className = "flip-face flip-face-back";
    inner.append(front, back);
    tile.appendChild(inner);

    let queue = shuffle(allItems);
    let cursor = tileIndex % queue.length; // desync tiles from the start
    let showingFront = true;
    let timer = null;

    function advance() {
      const item = queue[cursor];
      cursor++;
      if (cursor >= queue.length) {
        queue = shuffle(allItems);
        cursor = 0;
      }
      return item;
    }

    // Skip anything currently visible on this or any other tile, so the same
    // photo never shows twice on the wall at once. The pool (150+) is much
    // bigger than the tile count (30), so a free item is always found quickly.
    function nextItem() {
      const inUse = new Set(visibleIndexByTile.filter((v) => v !== -1));
      let candidate = advance();
      let attempts = 0;
      while (inUse.has(allItems.indexOf(candidate)) && attempts < queue.length) {
        candidate = advance();
        attempts++;
      }
      return candidate;
    }

    function fillFace(faceEl, item) {
      fillMediaFace(faceEl, item);
      faceEl.dataset.itemIndex = String(allItems.indexOf(item));
      const cap = document.createElement("span");
      cap.className = "flip-caption";
      cap.textContent = `${item.collectionTitle} · ${item.year}`;
      faceEl.appendChild(cap);
      return item;
    }

    function armTrigger(faceEl, item) {
      clearTimeout(timer);
      const video = faceEl.querySelector("video");
      if (video) {
        let fired = false;
        const trigger = () => {
          if (fired) return;
          fired = true;
          doFlip();
        };
        video.addEventListener("ended", trigger, { once: true });
        video.play().catch(() => {
          timer = setTimeout(trigger, 6000);
        });
        // safety net in case playback stalls or 'ended' never fires
        timer = setTimeout(trigger, 20000);
      } else {
        const dwell = 4500 + Math.random() * 3000;
        timer = setTimeout(doFlip, dwell);
      }
    }

    function doFlip() {
      clearTimeout(timer);
      const hiddenFace = showingFront ? back : front;
      const staleVideo = hiddenFace.querySelector("video");
      if (staleVideo) staleVideo.pause();
      const item = fillFace(hiddenFace, nextItem());
      visibleIndexByTile[tileIndex] = allItems.indexOf(item);
      tile.classList.toggle("flipped");
      showingFront = !showingFront;
      const onTransEnd = (e) => {
        if (e.target !== inner) return;
        inner.removeEventListener("transitionend", onTransEnd);
        armTrigger(hiddenFace, item);
      };
      inner.addEventListener("transitionend", onTransEnd);
    }

    tile.addEventListener("click", () => {
      const visibleFace = showingFront ? front : back;
      const idx = Number(visibleFace.dataset.itemIndex);
      openLightbox(allItems, idx);
    });

    const firstItem = fillFace(front, nextItem());
    visibleIndexByTile[tileIndex] = allItems.indexOf(firstItem);
    armTrigger(front, firstItem);

    return tile;
  }

  function renderWall() {
    app.innerHTML = "";
    visibleIndexByTile = new Array(NUM_TILES).fill(-1);
    const intro = document.createElement("div");
    intro.className = "page-intro";
    intro.innerHTML = `
      <h1>The Wall</h1>
      <p>A living mix of every collection, show, and process shot — tiles flip to something new once a photo's had its moment or a clip finishes playing.</p>
    `;
    app.appendChild(intro);

    const grid = document.createElement("div");
    grid.className = "wall-grid";
    for (let i = 0; i < NUM_TILES; i++) grid.appendChild(buildFlipTile(i));
    app.appendChild(grid);

    setActiveNav("/");
  }

  // ---------- My Story: single vertical chronological scroll ----------
  function storyNoteKey(year) {
    return `chrisgarber-story-note-${year}`;
  }

  function autoGrow(textarea) {
    textarea.style.height = "auto";
    textarea.style.height = `${textarea.scrollHeight}px`;
  }

  function buildStoryNote(year) {
    const textarea = document.createElement("textarea");
    textarea.className = "story-note";
    textarea.placeholder = `Write about ${year} — what you were working on, what changed, what mattered.`;
    textarea.rows = 2;
    textarea.value = localStorage.getItem(storyNoteKey(year)) || "";
    textarea.addEventListener("input", () => {
      localStorage.setItem(storyNoteKey(year), textarea.value);
      autoGrow(textarea);
    });
    requestAnimationFrame(() => autoGrow(textarea));
    return textarea;
  }

  function renderStory() {
    app.innerHTML = "";
    const intro = document.createElement("div");
    intro.className = "page-intro";
    intro.innerHTML = `
      <h1>My Story</h1>
      <p>Everything, most recent first — scroll down to go further back in time.</p>
    `;
    app.appendChild(intro);

    const story = document.createElement("div");
    story.className = "story";

    const byYear = new Map();
    for (const item of allItems) {
      if (!byYear.has(item.year)) byYear.set(item.year, []);
      byYear.get(item.year).push(item);
    }
    const years = [...byYear.keys()].sort((a, b) => b - a);

    for (const year of years) {
      const items = byYear.get(year).slice().reverse();
      const yearSection = document.createElement("section");
      yearSection.className = "story-year";

      const heading = document.createElement("div");
      heading.className = "story-year-heading";
      heading.innerHTML = `<h2>${year}</h2><span class="story-year-count">${items.length} piece${items.length === 1 ? "" : "s"}</span>`;
      yearSection.appendChild(heading);

      yearSection.appendChild(buildStoryNote(year));

      const grid = document.createElement("div");
      grid.className = "media-grid";
      const offset = hashOffset(year);
      items.forEach((item, i) => {
        grid.appendChild(mediaItemEl(item, i, items, sizeClassFor(i, offset)));
      });
      yearSection.appendChild(grid);

      story.appendChild(yearSection);
    }

    app.appendChild(story);
    setActiveNav("/story");
  }

  function setActiveNav(route) {
    document.querySelectorAll(".site-nav a").forEach((a) => {
      a.classList.toggle("active", a.dataset.route === route);
    });
  }

  // ---------- Router ----------
  function route() {
    const hash = location.hash || "#/";
    if (hash.startsWith("#/story")) {
      renderStory();
    } else {
      renderWall();
    }
    window.scrollTo(0, 0);
  }

  window.addEventListener("hashchange", route);

  fetch("data/media.json")
    .then((r) => r.json())
    .then((data) => {
      allItems = data;
      route();
    })
    .catch((err) => {
      app.innerHTML = `<p style="padding:3rem 0;color:#f88;">Couldn't load media.json — are you running this from a local server (not file://)? ${err}</p>`;
    });
})();
