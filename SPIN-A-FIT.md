# Spin a fit — handoff notes

Written 2027-01-01 by a Claude session working with Nick, for the Claude Code agent that maintains this repo.
Read this before touching `docs/toocute/spin/` or the "Spin a fit" section of `docs/toocute/index.html`.

## What was added

A "Spin a fit" section on the TooCute page (`docs/toocute/index.html`), between `section.one` and `section.two`.
Two gear wheels: TooCute tops ride the upper wheel, bottoms the lower. A visitor can press Spin (each free wheel
stops on a random piece), hold one wheel and spin the other, drag or swipe a wheel, click a neighbouring piece to
bring it to the centre, or use the arrow keys when the stage has focus (Shift turns the bottoms).

It is a port of Nick's "Hunting tooth closet" artifact, cut down to the movement itself. The wear log, laundry,
wear map, add-a-piece-from-a-photo and the 3D figure were left out on purpose: they are for running a personal
closet, not for a brand page.

## Files

| Path | What it is |
| --- | --- |
| `docs/toocute/index.html` | Three additions only: the `<link rel="stylesheet" href="spin/spin.css">` in `<head>`, the `<section class="mix" id="spin">` block, and `<script src="spin/spin.js" defer>` before `</body>`. |
| `docs/toocute/spin/spin.js` | The whole widget. One IIFE, no dependencies, no build step. Piece data is the `PIECES` array at the top. |
| `docs/toocute/spin/spin.css` | Styles. Uses the page's own custom properties (`--paper`, `--ink`, `--muted`, `--pink`, `--pink-ink`). |
| `docs/toocute/spin/img/*.webp` | Nine transparent cut-outs, longest side 960 px, about 500 KB in total. |
| `scripts/build-spin-pieces.py` | Remakes the cut-outs from files already in `docs/assets` and prints each piece's measurements. |
| `README.md` | Three lines added to the file list. |
| `SPIN-A-FIT.md` | This file. It sits at the repo root so Netlify (publish dir `docs/`) does not serve it. |

## The pieces

| id | Wheel | Source |
| --- | --- | --- |
| `mock-neck` | top | `docs/assets/docs/tech-packs/mohair-mock-neck-sizing-copy.pdf`, the S/M drawing |
| `vest` | top | `knitted-military-vest-copy.pdf`, page 1, front view |
| `they-bury-us-tee` | top | photo `docs/assets/img/they-bury-us/full/img-5354-2.jpg` (the back print) |
| `tank-black` | top | photo `docs/assets/img/toocute-tanks/full/img-5099-2-2.jpg` |
| `tank-cream` | top | photo `docs/assets/img/toocute-tanks/full/img-5114-2.jpg` |
| `cargos` | bottom | `new-cargo-pants-valentines-day-copy.pdf`, page 1, front view |
| `shorts-blue`, `shorts-sunset`, `shorts-green` | bottom | `toocute-mesh-shorts-copy.pdf`, page 1, the three "Front" drawings |

The drawings had measurement arrows and notes over them; the script paints those out. Names and the
fabric/collection line under each name (`n` and `m` in `PIECES`) were read off the tech-pack headers and the
collection names. Chris has not checked them.

Not included: the MTB Star Tee tech pack (`magic-toor-bus-star-tee-copy.jpg`). It reads as a Magic Toor Bus piece,
not TooCute. Hats and beanies are not on the wheels either; there is no third wheel.

## How a piece is described

Each entry in `PIECES`:

- `id` — file name in `spin/img/` without `.webp`
- `k` — `"top"` or `"bot"`
- `n`, `m` — name, and the muted line beside it
- `w`, `h` — the cut-out's pixel size
- `bw` (tops) — share of the image width taken by the body, sleeves excluded. Every top is drawn so its body is half a pitch wide.
- `ww` (bottoms) — share of the image width taken by the waistband. Every waistband is drawn 0.4 of a pitch wide.
- `ax` — where the centre line sits, as a share of the width
- `dy` (tops) — how far the hem sits above the image's lower edge, as a share of the height (sleeves that hang below the hem)
- `L`, `C` — lightness and colourfulness (CIELAB), used only for the one-line colour read under the wheels

The stage works out its own scale from the tallest top and the longest bottom (`TOPEXT`, `BOTEXT`), so a taller
piece shrinks everything slightly instead of overflowing.

## Adding or changing a piece

1. Get a transparent cut-out into `docs/toocute/spin/img/<id>.webp`, longest side about 960 px. Either add a job to
   `scripts/build-spin-pieces.py` (a seed point for a tech-pack drawing, a rectangle for a flat-lay photo) or drop in
   a cut-out made elsewhere.
2. Run `python3 scripts/build-spin-pieces.py` from the repo root. It needs `opencv-python`, `numpy` and `pdftoppm`.
   It rewrites the nine WebP files and prints the measurements as JSON.
3. Add the entry to `PIECES` in `spin.js`. The order in the array is the order on the wheel.
4. Three kinds of value are set by hand because the drawing does not give them, so do not overwrite them with the
   script's numbers: `mock-neck` has `bw: .6, ax: .51` (its sleeves hang against the body, so the script sees one
   wide shape), and the three shorts have `ww: .9, ax: .49` (their waistband arcs, so the script measures the corners).

## Things that will bite

- **Class names are all `spin-` prefixed.** The page has a global `.top` rule for its fixed header; an element with
  class `top` inside the widget picked up the header's styles. Keep the prefix on anything new.
- The page sets `img { width: 100%; height: 100%; object-fit: cover }` globally. The widget relies on the width and
  height and overrides `object-fit` to `contain`.
- **No page-level key or scroll capture.** Arrow keys are handled only on the focused stage, the stage has
  `touch-action: pan-y`, and the wheel handler ignores anything that is not a sideways scroll. The closet artifact
  bound the space bar and all scrolling; on this page that would break normal scrolling.
- The pieces are not created until the stage is within about 900 px of the viewport, and they roll in the first time
  a quarter of the stage is visible. A test that reads the wheels must scroll to `#spinbox` first.
- Sound: a tick per tooth through Web Audio, on by default, created only after the visitor's first press or drag.
  The choice is kept in `localStorage` under `toocute-spin-sound`.
- `prefers-reduced-motion` makes a spin jump straight to its result.
- The heading and lede do not carry the `rise` class, matching the other section headings after the 1 Jan redesign.

## How it was checked

Serve `docs/` (`python3 -m http.server` inside `docs/`) and open `/toocute/`. With Playwright at 1440×900 and as an
iPhone 13, against the page as of commit `f8f17b9`: spin, spin with a wheel held, both wheels held, dragging each
wheel, clicking a neighbour, arrow keys, vertical scrolling over the stage, reduced motion, no horizontal overflow
on the phone, no console errors. Swiping was exercised through pointer events, not on a real touch screen.

## Git state when this was written

A cloud session built this on the branch `origin/spin-a-fit`, then copied the files into this working tree on Nick's
Mac without being able to run git here. While that copy was under way, commit `f8f17b9` on `main` picked up the
first files to arrive. So, as of 1 Jan 2027, 18:50 ET:

- **Already on `main` (and so already served by Netlify):** `docs/toocute/spin/spin.js`, `spin.css` and the nine
  images. Nothing on the page loads them yet, so visitors see no change.
- **In this working tree, not yet committed:** the three additions to `docs/toocute/index.html` (the stylesheet link,
  the `<section class="mix" id="spin">` block, the script tag), the new lines in `README.md`,
  `scripts/build-spin-pieces.py`, and this file. `git status` should show exactly those four paths.
- **`origin/spin-a-fit`:** the same work with `main` merged in up to `f8f17b9`. Once the four paths above are
  committed on `main` the branch is redundant and can be deleted.
- The section goes live with the first push of `main` that includes the `index.html` change, because Netlify
  publishes `main`.
- The nine images on disk and on `main` carry a Content Credentials (`C2PA`) chunk of 5,768 bytes that the desktop
  app added when it wrote them here. The pixels are identical to what `scripts/build-spin-pieces.py` produces;
  rerunning the script writes them without that chunk, so git will show all nine as changed.

## Open questions for Nick or Chris

- Are the piece names and the fabric/collection lines right?
- Should the They Bury Us tee show its front (`img-5341-2.jpg`) instead of the back print?
- Does the MTB Star Tee belong on the wheels?
- Should sound start off?
