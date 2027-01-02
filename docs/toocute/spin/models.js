/* Spin a fit, on models. Three bands cut from the shoot photos are stacked into one figure: a hat (the head,
   from the top of the hat to the chin), a top (shoulders to the hem or waist) and a bottom (waist to the feet).
   Spin lands each free band on a random piece; Hold keeps a band; the arrows step through one band.

   Every piece is a region of a photo already in docs/assets, measured by eye as shares of that photo:
     f   the photo, under assets/img, without the thumb/ or full/ folder
     w,h the full photo's pixels
     cx  where the body's centre line sits across the photo
     hat: yt top of the hat, yc the chin, hw the width of the head
     top: ys the shoulder line, ye where the top ends (hem, waist, or the photo's lower edge), sw shoulder width
     bot: yw the waist, yf the feet, sw the same model's shoulder width (it sets the scale)
   n is the name, u the shop page when the piece is on sale, m a note shown under the name. */
(function () {
  "use strict";
  var box = document.getElementById("fitbox");
  if (!box) return;
  var SHOP = "https://www.toocutecollections.com/shop/p/";
  var PIECES = {
    hat: [
      { f: "collection-one/img-2187", w: 1266, h: 1900, cx: .50, yt: .07, yc: .68, hw: .58, n: "TooCute Beanie, Brown", m: "Collection One" },
      { f: "pure-bliss-hats/pb1", w: 1520, h: 1900, cx: .49, yt: .14, yc: .45, hw: .21, n: "Pure Bliss Cap, Black", m: "Pure Bliss" },
      { f: "collection-one/img-2227", w: 1266, h: 1900, cx: .50, yt: .11, yc: .62, hw: .50, n: "TooCute Beanie, Black", m: "Collection One" },
      { f: "pure-bliss-hats/pb6", w: 1520, h: 1900, cx: .46, yt: .27, yc: .68, hw: .33, n: "Pure Bliss Cap, Coral", m: "Pure Bliss" },
      { f: "pure-bliss-hats/pb5", w: 1520, h: 1900, cx: .38, yt: .07, yc: .50, hw: .30, n: "Pure Bliss Cap, Black", m: "Pure Bliss" }
    ],
    top: [
      { f: "love-collection/tclc-final-3", w: 1520, h: 1900, cx: .51, ys: .20, ye: .49, sw: .27, n: "Feel The Love Tee", u: "feelthelovetee", m: "Love Collection" },
      { f: "love-collection/tclc-final-14", w: 1520, h: 1900, cx: .53, ys: .19, ye: .51, sw: .28, n: "Love is Infinite Mohair Mock Neck", u: "mohair-mock-neck", m: "Love Collection" },
      { f: "collection-one/img-1641", w: 1266, h: 1900, cx: .50, ys: .32, ye: .90, sw: .56, n: "Find Your Dreams Hoodie, Red", m: "Collection One" },
      { f: "love-collection/tclc-final-9", w: 1520, h: 1900, cx: .45, ys: .23, ye: .48, sw: .27, n: "Feeling is Healing Crewneck", u: "feeling-is-healing-crewneck", m: "Love Collection" },
      { f: "self-care/selfcarehoodies-3-rounded", w: 1900, h: 1900, cx: .52, ys: .30, ye: .96, sw: .48, n: "Navy Self Care Hoodie", u: "navyselfcarehoodie", m: "Self Care Hoodies" },
      { f: "love-collection/tclc-final-19", w: 1520, h: 1900, cx: .50, ys: .20, ye: .40, sw: .25, n: "Cream Muscle Tank Top", u: "cream-muscle-tank-top", m: "Love Collection" },
      { f: "collection-one/img-1432", w: 1266, h: 1900, cx: .50, ys: .43, ye: 1, sw: .66, n: "Beauty Lies Within Tee, Black", m: "Collection One" },
      { f: "let-it-go/chase-front-final-2", w: 1520, h: 1900, cx: .48, ys: .47, ye: 1, sw: .62, n: "Let It Go Tee, Pink", m: "Let It Go" },
      { f: "love-collection/tclc-final-0", w: 1520, h: 1900, cx: .50, ys: .18, ye: .52, sw: .30, n: "Feel The Love Tee, Grey", u: "feelthelovetee", m: "Love Collection" },
      { f: "collection-one/img-2211", w: 1266, h: 1900, cx: .50, ys: .40, ye: 1, sw: .62, n: "Too x Cute Long Sleeve Shirt", u: "blacktooxcutelongsleeveshirt", m: "Collection One" },
      { f: "love-collection/tclc-final-17", w: 1520, h: 1900, cx: .51, ys: .21, ye: .44, sw: .25, n: "Black Muscle Tank Top", u: "black-muscle-tank-top", m: "Love Collection" },
      { f: "collection-one/img-2040", w: 1266, h: 1900, cx: .50, ys: .38, ye: 1, sw: .62, n: "Photo Crewneck, Black", m: "Collection One" },
      { f: "let-it-go/final-chris-insta", w: 1520, h: 1900, cx: .46, ys: .50, ye: 1, sw: .66, n: "Let It Go Tee, White", m: "Let It Go" },
      { f: "self-care/selfcarehoodies-1-rounded", w: 1900, h: 1900, cx: .62, ys: .30, ye: .66, sw: .38, n: "Baby Blue Self Care Hoodie", u: "babyblueselfcarehoodie", m: "Self Care Hoodies" },
      { f: "collection-one/img-1857", w: 1266, h: 1900, cx: .50, ys: .47, ye: 1, sw: .78, n: "Find Your Dreams Hoodie, Black", m: "Collection One" },
      { f: "love-collection/tclc-final-12", w: 1520, h: 1900, cx: .50, ys: .17, ye: .52, sw: .29, n: "Love is Infinite Mohair Mock Neck", u: "mohair-mock-neck", m: "Love Collection" },
      { f: "collection-one/img-2120", w: 1266, h: 1900, cx: .52, ys: .40, ye: 1, sw: .62, n: "Photo Crewneck, Grey", m: "Collection One" },
      { f: "unown-tees/img-4916-2", w: 1900, h: 1266, cx: .48, ys: .50, ye: .92, sw: .24, n: "Ivory Unown T Shirt", u: "ivoryunowntshirt", m: "Unown Tee's" }
    ],
    bot: [
      { f: "love-collection/tclc-final-3", w: 1520, h: 1900, cx: .51, yw: .49, yf: .96, sw: .27, n: "Wide Leg Cargo Pants", u: "cargo-pants", m: "Love Collection" },
      { f: "love-collection/tclc-final-5", w: 1520, h: 1900, cx: .48, yw: .41, yf: .96, sw: .27, n: "Green pleated skirt", m: "Styling, Love Collection shoot" },
      { f: "love-collection/tclc-final-14", w: 1520, h: 1900, cx: .52, yw: .50, yf: .97, sw: .28, n: "Light wash jeans", m: "Styling, Love Collection shoot" },
      { f: "love-collection/tclc-final-0", w: 1520, h: 1900, cx: .50, yw: .52, yf: .96, sw: .30, n: "Wide Leg Cargo Pants", u: "cargo-pants", m: "Love Collection" },
      { f: "love-collection/tclc-final-18", w: 1520, h: 1900, cx: .49, yw: .42, yf: .96, sw: .25, n: "Denim midi skirt", m: "Styling, Love Collection shoot" },
      { f: "love-collection/tclc-final-20", w: 1520, h: 1900, cx: .52, yw: .46, yf: .96, sw: .26, n: "Black stitched pants", m: "Styling, Love Collection shoot" },
      { f: "love-collection/tclc-final-19", w: 1520, h: 1900, cx: .50, yw: .41, yf: .96, sw: .25, n: "Wide Leg Cargo Pants", u: "cargo-pants", m: "Love Collection" }
    ]
  };
  var KINDS = ["hat", "top", "bot"], LABEL = { hat: "Hat", top: "Top", bot: "Bottom" };
  var HEAD = 0.56, NECK = 0.1;   // a head is drawn 0.56 of a shoulder width wide; a top starts 0.1 above its shoulder line
  // How tall each piece's band is, in shoulder widths.
  function tall(kind, p) {
    if (kind === "hat") return (p.yc - p.yt) * p.h * HEAD / (p.hw * p.w) + 0.06;
    if (kind === "top") return (p.ye - p.ys) * p.h / (p.sw * p.w) + NECK;
    return (p.yf - p.yw) * p.h / (p.sw * p.w);
  }
  var MAXH = KINDS.reduce(function (s, k) { return s + Math.max.apply(null, PIECES[k].map(function (p) { return tall(k, p); })); }, 0);

  var stage = box.querySelector(".fit-stage"), col = box.querySelector(".fit-col"), go = box.querySelector(".fit-go"), count = box.querySelector(".fit-count");
  var still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var state = {}, S = 100, busy = false;
  KINDS.forEach(function (k) {
    var band = document.createElement("div"), img = new Image(), prev = document.createElement("button"), next = document.createElement("button");
    band.className = "fit-band"; img.alt = ""; img.draggable = false; img.decoding = "async";
    prev.type = next.type = "button"; prev.className = "fit-step prev"; next.className = "fit-step next"; prev.textContent = "‹"; next.textContent = "›";
    prev.setAttribute("aria-label", "Previous " + LABEL[k].toLowerCase()); next.setAttribute("aria-label", "Next " + LABEL[k].toLowerCase());
    band.appendChild(img); band.appendChild(prev); band.appendChild(next); col.appendChild(band);
    var row = box.querySelector('[data-row="' + k + '"]');
    state[k] = { i: Math.floor(Math.random() * PIECES[k].length), held: false, band: band, img: img, name: row.querySelector(".fit-name"), hold: row.querySelector(".fit-hold") };
    prev.addEventListener("click", function () { if (!busy) set(k, state[k].i - 1, true); });
    next.addEventListener("click", function () { if (!busy) set(k, state[k].i + 1, true); });
    state[k].hold.addEventListener("click", function () {
      var st = state[k]; st.held = !st.held; st.hold.setAttribute("aria-pressed", String(st.held)); st.hold.textContent = st.held ? "Held" : "Hold"; st.band.classList.toggle("held", st.held);
    });
  });
  count.textContent = PIECES.hat.length + " hats, " + PIECES.top.length + " tops and " + PIECES.bot.length + " bottoms make " + (PIECES.hat.length * PIECES.top.length * PIECES.bot.length).toLocaleString() + " fits.";

  // Place a band's photo so the piece is the right size and its centre line is on the column's.
  function place(k) {
    var st = state[k], p = PIECES[k][st.i], colW = S * 2.5, hgt = tall(k, p) * S, scale, top;
    if (k === "hat") { scale = HEAD * S / (p.hw * p.w); top = -(p.yt * p.h * scale) + 0.06 * S; }
    else if (k === "top") { scale = S / (p.sw * p.w); top = -(p.ys * p.h * scale) + NECK * S; }
    else { scale = S / (p.sw * p.w); top = -(p.yw * p.h * scale); }
    st.band.style.width = colW + "px"; st.band.style.height = hgt + "px";
    st.img.style.width = p.w * scale + "px"; st.img.style.height = p.h * scale + "px";
    st.img.style.left = colW / 2 - p.cx * p.w * scale + "px"; st.img.style.top = top + "px";
  }
  function set(k, i, settle) {
    var st = state[k], n = PIECES[k].length; st.i = ((i % n) + n) % n;
    var p = PIECES[k][st.i], thumb = "../assets/img/" + p.f.replace("/", "/thumb/") + ".jpg";
    st.img.src = thumb; place(k);
    if (!settle) return;
    // Sharpen with the full photo once the band has stopped on it.
    var full = new Image(), at = st.i;
    full.onload = function () { if (state[k].i === at && !busy) st.img.src = full.src; };
    full.src = thumb.replace("/thumb/", "/full/");
    st.name.replaceChildren();
    var t = p.u ? document.createElement("a") : document.createElement("span"); t.textContent = p.n; if (p.u) t.href = SHOP + p.u;
    st.name.appendChild(t);
    if (p.m) { var m = document.createElement("small"); m.textContent = p.m; st.name.appendChild(m); }
    st.band.classList.remove("land"); void st.band.offsetWidth; st.band.classList.add("land");
  }
  function size() {
    var h = stage.clientHeight - 40, w = stage.clientWidth;
    S = Math.max(40, Math.min(h / MAXH, (w - 16) / 2.5));
    KINDS.forEach(place);
  }
  function spin() {
    if (busy) return;
    var free = KINDS.filter(function (k) { return !state[k].held; });
    if (!free.length) return;
    if (still) { free.forEach(function (k) { set(k, Math.floor(Math.random() * PIECES[k].length), true); }); return; }
    busy = true; go.disabled = true;
    var left = free.length;
    free.forEach(function (k, order) {
      var n = PIECES[k].length, steps = 12 + order * 6, target = Math.floor(Math.random() * n), i = state[k].i;
      if (n > 1 && target === i) target = (target + 1) % n;
      (function tick(s) {
        if (s >= steps) { set(k, target, false); if (--left === 0) { busy = false; go.disabled = false; free.forEach(function (f) { set(f, state[f].i, true); }); } return; }
        i = (i + 1) % n; set(k, i, false);
        setTimeout(function () { tick(s + 1); }, 55 + Math.pow(s / steps, 3) * 260);
      })(0);
    });
  }
  go.addEventListener("click", spin);
  KINDS.forEach(function (k) { set(k, state[k].i, true); });
  size();
  if ("ResizeObserver" in window) new ResizeObserver(size).observe(stage); else addEventListener("resize", size);

  // The switch between the model photos and the cut-out wheels.
  var tabs = document.querySelectorAll(".fit-tabs button");
  tabs.forEach(function (b) {
    b.addEventListener("click", function () {
      tabs.forEach(function (o) { o.setAttribute("aria-pressed", String(o === b)); document.getElementById(o.dataset.panel).hidden = o !== b; });
      size(); dispatchEvent(new Event("resize"));
    });
  });
})();
