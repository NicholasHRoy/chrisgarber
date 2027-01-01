/* Spin a fit: TooCute tops ride one gear wheel and bottoms another. Spin both to land on a random pairing,
   hold a wheel to keep its piece, or drag a wheel to choose. Nothing is matched, so every top can meet every bottom.

   Each piece is a cut-out in spin/img. w/h are the cut-out's pixels, bw/ww the share of that width taken by the
   body (tops) or waistband (bottoms), ax where its centre line sits, dy how far the hem sits above the image's
   lower edge, L/C its lightness and colourfulness. scripts/build-spin-pieces.py makes the cut-outs and prints these. */
(function () {
  "use strict";
  var box = document.getElementById("spinbox");
  if (!box) return;

  var PIECES = [
    { id: "mock-neck", k: "top", n: "True Love Mock Neck", m: "Mohair · Spring/Summer 2024", w: 710, h: 960, bw: .6, ax: .51, dy: .074, L: 58, C: 71 },
    { id: "tank-black", k: "top", n: "TooCute Tank, Black", m: "TooCute Tank Tops", w: 746, h: 865, bw: .85, ax: .484, dy: .008, L: 6, C: 2 },
    { id: "they-bury-us-tee", k: "top", n: "They Bury Us Tee", m: "Back print · They Bury Us", w: 960, h: 861, bw: .709, ax: .498, dy: .03, L: 9, C: 14 },
    { id: "vest", k: "top", n: "Sweater Vest w/ Buttons", m: "Rib knit, 100% cotton", w: 613, h: 915, bw: .836, ax: .498, dy: .003, L: 6, C: 0 },
    { id: "tank-cream", k: "top", n: "TooCute Tank, Cream", m: "TooCute Tank Tops", w: 675, h: 785, bw: .832, ax: .493, dy: .008, L: 77, C: 1 },
    { id: "cargos", k: "bot", n: "Loose Straight Cargos", m: "100% cotton · Valentine Drop 2024", w: 580, h: 960, ww: .764, ax: .5, L: 17, C: 0 },
    { id: "shorts-blue", k: "bot", n: "Mesh Shorts, Crystal Blue", m: "Mesh, lined in white", w: 756, h: 857, ww: .9, ax: .49, L: 75, C: 25 },
    { id: "shorts-sunset", k: "bot", n: "Mesh Shorts, Yellow to Purple", m: "Mesh, lined in black", w: 761, h: 857, ww: .9, ax: .49, L: 52, C: 44 },
    { id: "shorts-green", k: "bot", n: "Mesh Shorts, Forest Green", m: "Mesh, lined in white", w: 757, h: 857, ww: .9, ax: .49, L: 47, C: 52 }
  ];
  var TOPS = PIECES.filter(function (x) { return x.k === "top"; }), BOTS = PIECES.filter(function (x) { return x.k === "bot"; });

  var q = function (s) { return box.querySelector(s); };
  var mod = function (a, n) { return ((a % n) + n) % n; };
  var el = function (tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  var setText = function (e, t) { if (e.textContent !== t) e.textContent = t; };

  var stage = q(".spin-stage"), rail = q(".spin-rail"), gears = q(".spin-gears").querySelectorAll("g"), gT = gears[0], gB = gears[1];
  var hint = q(".spin-hint"), bSpin = q(".spin-go"), bSnd = q(".spin-snd"), readEl = q(".spin-read"), said = q(".spin-said");
  var nameEls = [q("[data-name=top]"), q("[data-name=bot]")], holdEls = [q("[data-hold=top]"), q("[data-hold=bot]")];

  /* ───────────── the two wheels ───────────── */
  var mkW = function (kind, items) { return { kind: kind, items: items, n: items.length, pos: 0, vel: 0, tgt: 0, last: 0, drag: false, spin: null, hold: false, els: [] }; };
  var Wt = mkW("top", TOPS), Wb = mkW("bot", BOTS), WHEELS = [Wt, Wb];
  var curIdx = function (w) { return mod(w.tgt, w.n); }, curItem = function (w) { return w.items[mod(w.tgt, w.n)]; };
  var near = function (d, n) { d = mod(d, n); return d > n / 2 ? d - n : d; };
  var nv = function (w) { return Math.max(w.n, 7); };        // a wheel is drawn with at least seven teeth, so a small rack still sits on a wide arc
  var spinning = false, built = false;

  function mkG(it, i, kind) {
    var e = el("div", "spin-g spin-" + kind); e.dataset.k = kind; e.dataset.i = i;
    var im = new Image(); im.alt = ""; im.draggable = false; im.decoding = "async"; im.src = "spin/img/" + it.id + ".webp";
    e.append(im, el("span", "spin-tag", "Held")); return e;
  }

  var G = { W: 0, H: 0, cx: 0, cy: 0, p: 300, R1: 0, R2: 0, sep: 0, sepT: 0 };
  var OV = .035;                                              // how far a top overlaps the waistband, as a share of the pitch
  var topH = function (it) { return .5 / it.bw * it.h / it.w; }, botH = function (it) { return .4 / it.ww * it.h / it.w; };
  var TOPEXT = Math.max.apply(null, TOPS.map(function (it) { return topH(it) * (1 - (it.dy || 0)); })) - OV;
  var BOTEXT = Math.max.apply(null, BOTS.map(botH)) - OV;

  function gearPath(R, N, phase) {
    var m = 2 * R / N, Ra = R + m * .9, Rr = R - m * 1.1, dl = 2 * Math.PI / N, d = "";
    for (var k = 0; k < N; k++) {
      var a = phase + k * dl;
      [[Rr, -.27], [Ra, -.13], [Ra, .13], [Rr, .27]].forEach(function (s) { var an = a + s[1] * dl; d += (d ? "L" : "M") + (s[0] * Math.cos(an)).toFixed(1) + " " + (s[0] * Math.sin(an)).toFixed(1); });
    }
    return d + "Z";
  }
  function spokes(R, N, r0, r1, phase) {
    var s = "";
    for (var k = 0; k < N; k++) { var a = phase + (k + .5) * 2 * Math.PI / N, c = Math.cos(a), y = Math.sin(a); s += '<line x1="' + (r0 * c).toFixed(1) + '" y1="' + (r0 * y).toFixed(1) + '" x2="' + (r1 * c).toFixed(1) + '" y2="' + (r1 * y).toFixed(1) + '"/>'; }
    return s;
  }
  function layout() {
    var r = stage.getBoundingClientRect(); G.W = r.width; G.H = r.height; if (!G.W || !G.H || !built) return;
    var padT = 30, padB = 26;
    var pW = G.W >= 900 ? Math.min(380, Math.max(250, G.W * .27)) : Math.min(330, G.W * .6);
    G.p = Math.min(pW, (G.H - padT - padB) / (TOPEXT + BOTEXT));
    G.cx = G.W / 2; G.cy = padT + (G.H - padT - padB - (TOPEXT + BOTEXT) * G.p) / 2 + TOPEXT * G.p;
    var n1 = nv(Wt), n2 = nv(Wb); G.R1 = n1 * G.p / (2 * Math.PI); G.R2 = n2 * G.p / (2 * Math.PI);
    var size = function (e, w, h, ox, oy) { e._w = w; e._h = h; e.style.width = w + "px"; e.style.height = h + "px"; e.style.transformOrigin = ox + "px " + oy + "px"; };
    TOPS.forEach(function (it, i) { var h = topH(it) * G.p, w = h * it.w / it.h; size(Wt.els[i], w, h, it.ax * w, h); });
    BOTS.forEach(function (it, i) { var h = botH(it) * G.p, w = h * it.w / it.h; size(Wb.els[i], w, h, it.ax * w, 0); });
    var m1 = 2 * G.R1 / (n1 * 5), m2 = 2 * G.R2 / (n2 * 5);
    gT.innerHTML = '<path class="body" d="' + gearPath(G.R1, n1 * 5, Math.PI / 2) + '"/><circle class="pitch" r="' + G.R1.toFixed(1) + '"/><circle r="' + (G.R1 - m1 * 2.6).toFixed(1) + '"/>' + spokes(G.R1, n1, G.R1 - m1 * 2.6, G.R1 - m1 * 2.6 - G.p * 1.25, Math.PI / 2);
    gB.innerHTML = '<path class="body" d="' + gearPath(G.R2, n2 * 5, -Math.PI / 2 + Math.PI / (n2 * 5)) + '"/><circle class="pitch" r="' + G.R2.toFixed(1) + '"/><circle r="' + (G.R2 - m2 * 2.6).toFixed(1) + '"/><circle r="' + (G.p * .2).toFixed(1) + '"/><circle r="' + (G.p * .05).toFixed(1) + '"/>' + spokes(G.R2, n2, G.R2 - m2 * 2.6, G.p * .2, -Math.PI / 2);
    var pl = q(".spin-pt.l"), pr = q(".spin-pt.r"); pl.style.left = (G.cx - .5 * G.p) + "px"; pr.style.left = (G.cx + .5 * G.p) + "px"; pl.style.top = pr.style.top = G.cy + "px";
    draw();
  }
  function place(w, R, up) {
    var N = nv(w);
    for (var i = 0; i < w.n; i++) {
      var e = w.els[i], d = i - w.pos; d -= w.n * Math.round(d / w.n); var ad = Math.abs(d);
      if (ad > 2.25) { if (e._v !== 0) { e.style.visibility = "hidden"; e._v = 0; } continue; }
      if (e._v !== 1) { e.style.visibility = "visible"; e._v = 1; }
      var th = d * 2 * Math.PI / N, it = w.items[i];
      var x = G.cx + R * Math.sin(th), lift = R * (1 - Math.cos(th));
      var s = 1 - .24 * Math.min(ad, 1) - .08 * Math.min(Math.max(ad - 1, 0), 1);
      var o = ad < 1 ? 1 - .5 * ad : Math.max(0, .5 * (1.9 - ad) / .9);
      if (w.n < 5) o *= Math.max(0, Math.min(1, (w.n / 2 - ad) / .4));   // a piece leaving one side of a small wheel fades before it returns on the other
      var tx = x - it.ax * e._w, ty = up ? G.cy - G.sep - lift + OV * G.p - e._h * (1 - (it.dy || 0)) : G.cy + G.sep + lift - OV * G.p;
      e.style.transform = "translate(" + tx.toFixed(2) + "px," + ty.toFixed(2) + "px) rotate(" + ((up ? -.5 : .4) * th).toFixed(4) + "rad) scale(" + s.toFixed(4) + ")";
      e.style.opacity = o.toFixed(3); e.style.zIndex = (up ? 30 : 20) - Math.round(ad * 4);
    }
  }
  function draw() {
    place(Wt, G.R1, true); place(Wb, G.R2, false);
    gT.setAttribute("transform", "translate(" + G.cx.toFixed(1) + " " + (G.cy - G.sep - G.R1).toFixed(1) + ") rotate(" + (Wt.pos * 360 / nv(Wt)).toFixed(3) + ")");
    gB.setAttribute("transform", "translate(" + G.cx.toFixed(1) + " " + (G.cy + G.sep + G.R2).toFixed(1) + ") rotate(" + (-Wb.pos * 360 / nv(Wb)).toFixed(3) + ")");
  }

  /* ───────────── motion: a spring per wheel, a run-down when spun, a click per tooth ───────────── */
  var still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var running = false, lastTs = 0, AC = null, lastTick = 0, sound = true;
  try { sound = localStorage.getItem("toocute-spin-sound") !== "off"; } catch (e) { }
  function unlock() {
    hint.classList.add("off"); if (AC || !sound) return;
    try { AC = new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === "suspended") AC.resume(); } catch (e) { AC = null; }
  }
  function tick(w, land) {
    if (!AC || !sound || AC.state !== "running") return; var t = AC.currentTime, hi = w === Wt;
    if (!land) { if (t - lastTick < .026) return; lastTick = t; }
    var o = AC.createOscillator(), f = AC.createBiquadFilter(), g = AC.createGain(), len = land ? .16 : .05;
    o.type = "square"; o.frequency.setValueAtTime(land ? (hi ? 520 : 390) : (hi ? 1900 : 1250), t); o.frequency.exponentialRampToValueAtTime(land ? (hi ? 180 : 130) : (hi ? 700 : 460), t + len * .6);
    f.type = "bandpass"; f.frequency.value = land ? 600 : (hi ? 2400 : 1500); f.Q.value = land ? 1.2 : 3;
    g.gain.setValueAtTime(land ? .11 : .05, t); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    o.connect(f); f.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + len + .01);
  }
  function frame(ts) {
    var dt = Math.min(.034, (ts - lastTs) / 1000 || .016); lastTs = ts; var live = false, landed = false;
    WHEELS.forEach(function (w) {
      if (w.drag) live = true;
      else if (w.spin) {
        var u = Math.min(1, (ts - w.spin.t0) / w.spin.dur), e = 1 - Math.pow(1 - u, 4);
        w.pos = w.spin.from + (w.spin.to - w.spin.from) * e; w.vel = 0;
        if (u >= 1) { w.pos = w.tgt; w.spin = null; tick(w, true); landed = true; } live = true;
      }
      else if (still) { w.pos = w.tgt; w.vel = 0; }
      else { var a = 150 * (w.tgt - w.pos) - 20 * w.vel; w.vel += a * dt; w.pos += w.vel * dt; if (Math.abs(w.tgt - w.pos) < .0006 && Math.abs(w.vel) < .004) { w.pos = w.tgt; w.vel = 0; } else live = true; }
      var r = Math.round(w.pos); if (r !== w.last) { w.last = r; tick(w); if (spinning) names(true); }
    });
    var ds = G.sepT - G.sep; if (Math.abs(ds) > .05) { G.sep += ds * Math.min(1, dt * 14); live = true; } else G.sep = G.sepT;
    draw();
    if (spinning && !Wt.spin && !Wb.spin) { spinning = false; G.sepT = 0; render(); live = true; } else if (landed) names(true);
    if (live) requestAnimationFrame(frame); else { running = false; rail.classList.remove("moving"); }
  }
  function kick() { if (!running) { running = true; rail.classList.add("moving"); lastTs = performance.now(); requestAnimationFrame(frame); } }
  function changed() { render(); kick(); }
  function turn(w, d) { if (w.n > 1 && !spinning) { w.tgt += d; changed(); } }

  /* Spin: each free wheel runs on and stops on a piece picked at random. */
  function spin() {
    unlock(); if (spinning || !built) return;
    if (Wt.hold && Wb.hold) { say("Both wheels are held. Release one to spin."); return; }
    var now = performance.now();
    WHEELS.forEach(function (w) {
      if (w.hold) return; var cur = curIdx(w), pool = [];
      for (var i = 0; i < w.n; i++) if (i !== cur) pool.push(i);
      var k = mod(pool[Math.floor(Math.random() * pool.length)] - cur, w.n), least = w === Wt ? 13 : 17; while (k < least) k += w.n;
      w.tgt += k;
      if (still) { w.pos = w.tgt; w.last = Math.round(w.pos); } else w.spin = { from: w.pos, to: w.tgt, t0: now, dur: (w === Wt ? 1500 : 2150) + Math.min(700, k * 9) };
    });
    if (still) { render(); draw(); return; }
    spinning = true; G.sepT = Math.max(5, G.p * .022); render(); kick();
  }

  /* drag a wheel on its own; press a neighbour to bring it to the centre. Up-and-down swipes are left to the page. */
  var dg = null;
  stage.addEventListener("pointerdown", function (e) {
    if (e.button || spinning || !built) return; var r = stage.getBoundingClientRect();
    dg = { x0: e.clientX, w: e.clientY - r.top < G.cy ? Wt : Wb, moved: false, p0: 0, lx: e.clientX, lt: performance.now(), v: 0, tgt: e.target };
    try { stage.setPointerCapture(e.pointerId); } catch (_) { }
  });
  stage.addEventListener("pointermove", function (e) {
    if (!dg) return; var dx = e.clientX - dg.x0;
    if (!dg.moved) { if (Math.abs(dx) < 6) return; dg.moved = true; dg.p0 = dg.w.pos; dg.x0 = e.clientX; dx = 0; dg.w.drag = true; dg.w.vel = 0; G.sepT = Math.max(6, G.p * .028); stage.classList.add("drag"); unlock(); }
    var now = performance.now(), k = 1 / (G.p * .9);
    if (now > dg.lt) dg.v = .7 * dg.v + .3 * (-(e.clientX - dg.lx) * k / ((now - dg.lt) / 1000));
    dg.lx = e.clientX; dg.lt = now; dg.w.pos = dg.p0 - dx * k; kick();
  });
  function endDrag(e) {
    if (!dg) return; var d = dg; dg = null; stage.classList.remove("drag");
    if (d.moved) { var w = d.w; w.drag = false; G.sepT = 0; var fl = performance.now() - d.lt < 90 ? Math.max(-2.5, Math.min(2.5, d.v * .16)) : 0; w.tgt = Math.round(w.pos + fl); w.vel = 0; changed(); }
    else if (e.type === "pointerup") {
      unlock(); var g = d.tgt.closest && d.tgt.closest(".spin-g"); if (!g) return;
      var wh = g.dataset.k === "top" ? Wt : Wb, dl = near(+g.dataset.i - curIdx(wh), wh.n); if (dl) turn(wh, dl);
    }
  }
  stage.addEventListener("pointerup", endDrag); stage.addEventListener("pointercancel", endDrag);
  var acc = 0, lastStep = 0, lastWheel = 0;
  stage.addEventListener("wheel", function (e) {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || !built) return;      // only a sideways scroll turns a wheel
    e.preventDefault(); var now = performance.now(); if (now - lastWheel > 220) acc = 0; lastWheel = now; acc += e.deltaX;
    if (Math.abs(acc) > 46 && now - lastStep > 115) { unlock(); turn(e.clientY - stage.getBoundingClientRect().top < G.cy ? Wt : Wb, acc > 0 ? 1 : -1); acc = 0; lastStep = now; }
  }, { passive: false });
  stage.addEventListener("keydown", function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey || !built) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") { unlock(); turn(e.shiftKey ? Wb : Wt, e.key === "ArrowRight" ? 1 : -1); e.preventDefault(); }
  });

  /* ───────────── reading a fit: a description of the two colours, never a verdict ───────────── */
  function read(T, B) {
    var r = [], d = T.L - B.L;
    if (T.L < 22 && B.L < 22 && T.C < 9 && B.C < 9) r.push("All dark");
    else if (d > 26) r.push("Light over dark"); else if (d < -26) r.push("Dark over light");
    else if (Math.abs(d) < 9) r.push("Tonal"); else r.push("Low contrast");
    if (T.C > 40 && B.C > 40) r.push("colour on colour"); else if (T.C > 40) r.push("colour leads"); else if (B.C > 40) r.push("colour underneath");
    return r.join(" · ");
  }

  function names(live) {
    WHEELS.forEach(function (w, j) {
      var it = live ? w.items[mod(Math.round(w.pos), w.n)] : curItem(w), node = nameEls[j];
      if (node._id === it.id) return; node._id = it.id;
      node.textContent = ""; node.append(el("b", null, it.n), el("small", null, it.m));
    });
  }
  var sayT = 0;
  function say(msg) { setText(readEl, msg); setText(said, msg); clearTimeout(sayT); sayT = setTimeout(render, 2800); }
  function render() {
    clearTimeout(sayT);
    var T = curItem(Wt), B = curItem(Wb);
    names(spinning);
    setText(readEl, spinning ? "Spinning…" : read(T, B));
    if (!spinning) setText(said, T.n + " with " + B.n);
    WHEELS.forEach(function (w, j) {
      var b = holdEls[j]; b.setAttribute("aria-pressed", w.hold); setText(b, w.hold ? "Held" : "Hold"); b.disabled = spinning;
      w.els.forEach(function (e, i) { e.classList.toggle("held", w.hold && i === curIdx(w) && !spinning); });
    });
    bSpin.disabled = spinning;
  }

  holdEls.forEach(function (b, j) { b.addEventListener("click", function () { var w = WHEELS[j]; w.hold = !w.hold; render(); }); });
  bSpin.addEventListener("click", spin);
  function sndShow() { bSnd.setAttribute("aria-pressed", sound); bSnd.textContent = sound ? "Sound on" : "Sound off"; }
  bSnd.addEventListener("click", function () { sound = !sound; try { localStorage.setItem("toocute-spin-sound", sound ? "on" : "off"); } catch (e) { } sndShow(); if (sound) { unlock(); tick(Wt); } });
  sndShow();
  if (matchMedia("(pointer: coarse)").matches) hint.textContent = "Swipe a wheel, or press Spin";
  q(".spin-count").textContent = TOPS.length + " tops × " + BOTS.length + " bottoms = " + TOPS.length * BOTS.length + " fits";

  /* ───────────── start: the pieces load once the wheels are near the screen, and roll in the first time they are seen ───────────── */
  function build() {
    if (built) return; built = true;
    WHEELS.forEach(function (w) { w.els = w.items.map(function (it, i) { return mkG(it, i, w.kind); }); w.els.forEach(function (e) { rail.appendChild(e); }); });
    layout(); render();
    if ("ResizeObserver" in window) new ResizeObserver(layout).observe(stage); else addEventListener("resize", layout);
  }
  function rollIn() { if (!still) { Wt.pos -= 2.4; Wb.pos -= 2.4; } kick(); }
  if ("IntersectionObserver" in window) {
    var soon = new IntersectionObserver(function (l) { if (l.some(function (x) { return x.isIntersecting; })) { soon.disconnect(); build(); } }, { rootMargin: "900px 0px" });
    var seen = new IntersectionObserver(function (l) { if (l.some(function (x) { return x.isIntersecting; })) { seen.disconnect(); build(); rollIn(); } }, { threshold: .25 });
    soon.observe(stage); seen.observe(stage);
  } else { build(); rollIn(); }
})();
