/* Spin a fit: a hat, a top and a bottom, each cut out of a shoot photo, stacked into one figure.
   Spin lands each free piece on a random one; Hold keeps a piece; the arrows step through one kind.

   The pieces and their measurements come from spin/fit.json, which scripts/build-fit-pieces.py writes along with
   the cut-outs in spin/fit/. For each piece: w and h are the cut-out's pixels; u is how many of those pixels make
   one head width (hats) or one shoulder width (tops and bottoms); ax is where the neck centre (hats, tops) or the
   waist centre (bottoms) sits across the cut-out; tops also carry hx and hy, where the centre of the hem sits
   across and down the cut-out, because arms can hang below the hem. */
(function () {
  "use strict";
  var box = document.getElementById("fitbox");
  if (!box) return;
  var KINDS = ["hat", "top", "bot"], LABEL = { hat: "hat", top: "top", bot: "bottom" };
  var HEAD = 0.5, NECK_LAP = 0.06, WAIST_LAP = 0.1;   // in shoulder widths; keep in step with build-fit-pieces.py
  var stage = box.querySelector(".fit-stage"), go = box.querySelector(".fit-go"), count = box.querySelector(".fit-count");
  var still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var P = null, st = {}, S = 100, busy = false, maxH = 5;

  function scaleOf(k, p) { return (k === "hat" ? HEAD : 1) * S / p.u; }
  // Where everything goes: the hat on top, the top's neck under it, the bottom's waist under the top's hem.
  function layout() {
    if (!P) return;
    var W = stage.clientWidth, H = stage.clientHeight, pad = 18;
    S = Math.max(36, Math.min((H - pad * 2) / maxH, (W - 120) / 2.4));
    var hat = P.hat[st.hat.i], top = P.top[st.top.i], bot = P.bot[st.bot.i];
    var sh = scaleOf("hat", hat), sT = scaleOf("top", top), sb = scaleOf("bot", bot), cx = W / 2;
    var hatH = hat.h * sh, topH = top.h * top.hy * sT;
    var ty = pad + hatH - NECK_LAP * S, by = ty + topH - WAIST_LAP * S;
    var hem = cx - top.ax * top.w * sT + top.hx * top.w * sT;
    put(st.hat.img, hat, sh, cx - hat.ax * hat.w * sh, pad);
    put(st.top.img, top, sT, cx - top.ax * top.w * sT, ty);
    put(st.bot.img, bot, sb, hem - bot.ax * bot.w * sb, by);
    var mid = { hat: pad + hatH * 0.5, top: ty + topH * 0.5, bot: by + Math.min(bot.h * sb, S * 1.6) * 0.5 }, reach = Math.min(W / 2 - 30, S * 1.55);
    KINDS.forEach(function (k) {
      st[k].prev.style.left = cx - reach + "px"; st[k].next.style.left = cx + reach + "px";
      st[k].prev.style.top = st[k].next.style.top = mid[k] + "px";
      st[k].tag.style.left = cx + "px"; st[k].tag.style.top = mid[k] + "px";
    });
  }
  function put(img, p, s, x, y) { img.style.width = p.w * s + "px"; img.style.height = p.h * s + "px"; img.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px)"; }
  function set(k, i, settle) {
    var n = P[k].length, s = st[k]; s.i = ((i % n) + n) % n;
    var p = P[k][s.i];
    s.img.src = "spin/fit/" + p.id + ".webp";
    layout();
    if (!settle) return;
    s.name.replaceChildren();
    var t = document.createElement(p.url ? "a" : "span"); t.textContent = p.n; if (p.url) t.href = p.url;
    s.name.appendChild(t);
    if (p.m) { var m = document.createElement("small"); m.textContent = p.m; s.name.appendChild(m); }
    s.img.classList.remove("land"); void s.img.offsetWidth; s.img.classList.add("land");
  }
  function spin() {
    if (busy || !P) return;
    var free = KINDS.filter(function (k) { return !st[k].held; });
    if (!free.length) return;
    if (still) { free.forEach(function (k) { set(k, Math.floor(Math.random() * P[k].length), true); }); return; }
    busy = true; go.disabled = true;
    var left = free.length;
    free.forEach(function (k, order) {
      var n = P[k].length, steps = 10 + order * 6, target = Math.floor(Math.random() * n), i = st[k].i;
      if (n > 1 && target === i) target = (target + 1) % n;
      (function tick(s) {
        if (s >= steps) { set(k, target, true); if (--left === 0) { busy = false; go.disabled = false; } return; }
        i = (i + 1) % n; set(k, i, false);
        setTimeout(function () { tick(s + 1); }, 60 + Math.pow(s / steps, 3) * 260);
      })(0);
    });
  }

  function start(data) {
    P = data;
    // Draw bottoms first so tops sit over the waistband and the hat over the collar.
    ["bot", "top", "hat"].forEach(function (k) {
      var img = new Image(); img.alt = ""; img.draggable = false; img.decoding = "async"; stage.appendChild(img);
      st[k] = { img: img };
    });
    KINDS.forEach(function (k) {
      var row = box.querySelector('[data-row="' + k + '"]'), s = st[k];
      s.i = Math.floor(Math.random() * P[k].length); s.held = false; s.name = row.querySelector(".fit-name"); s.hold = row.querySelector(".fit-hold");
      s.prev = document.createElement("button"); s.next = document.createElement("button"); s.tag = document.createElement("span");
      s.prev.type = s.next.type = "button"; s.prev.className = s.next.className = "fit-step"; s.prev.textContent = "‹"; s.next.textContent = "›";
      s.prev.setAttribute("aria-label", "Previous " + LABEL[k]); s.next.setAttribute("aria-label", "Next " + LABEL[k]);
      s.tag.className = "fit-held"; s.tag.textContent = "Held"; s.tag.hidden = true;
      stage.appendChild(s.prev); stage.appendChild(s.next); stage.appendChild(s.tag);
      s.prev.addEventListener("click", function () { if (!busy) set(k, s.i - 1, true); });
      s.next.addEventListener("click", function () { if (!busy) set(k, s.i + 1, true); });
      s.hold.addEventListener("click", function () { s.held = !s.held; s.hold.setAttribute("aria-pressed", String(s.held)); s.hold.textContent = s.held ? "Held" : "Hold"; s.tag.hidden = !s.held; });
    });
    var tall = function (k) { return Math.max.apply(null, P[k].map(function (p) { return p.h * (k === "top" ? p.hy : 1) * (k === "hat" ? HEAD : 1) / p.u; })); };
    maxH = tall("hat") + tall("top") + tall("bot") - NECK_LAP - WAIST_LAP;
    count.textContent = P.hat.length + " hats, " + P.top.length + " tops and " + P.bot.length + " bottoms make " + (P.hat.length * P.top.length * P.bot.length).toLocaleString() + " fits.";
    KINDS.forEach(function (k) { set(k, st[k].i, true); });
    // Fetch the rest once, so a spin does not wait on the network.
    KINDS.forEach(function (k) { P[k].forEach(function (p) { new Image().src = "spin/fit/" + p.id + ".webp"; }); });
    go.addEventListener("click", spin);
    if ("ResizeObserver" in window) new ResizeObserver(layout).observe(stage); else addEventListener("resize", layout);
  }
  // Nothing loads until the stage is near the screen.
  function load() { fetch("spin/fit.json").then(function (r) { return r.json(); }).then(start).catch(function () { count.textContent = "The pieces could not be loaded. Reload the page to try again."; }); }
  if ("IntersectionObserver" in window) {
    var near = new IntersectionObserver(function (l) { if (l[0].isIntersecting) { near.disconnect(); load(); } }, { rootMargin: "900px" });
    near.observe(stage);
  } else load();
})();
