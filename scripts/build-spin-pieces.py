#!/usr/bin/env python3
"""Builds the cut-out garments for the "Spin a fit" wheels on the TooCute page (docs/toocute/spin/img).

Sources, all already in the site:
  - tech-pack PDFs in docs/assets/docs/tech-packs (the drawn flats: mock neck, vest, cargos, mesh shorts)
  - flat-lay photos in docs/assets/img (They Bury Us tee on grass, the two tanks on sand)

Each drawing is lifted off its page and its measurement notes are painted out; each photo is cut from its
background. The script then prints the numbers docs/toocute/spin/spin.js keeps for every piece (size, body or
waistband width, centre line, hem, lightness and colourfulness). Three are set by hand in spin.js because the
drawing does not give them: the mock neck's bw and ax (its sleeves hang beside the body) and the shorts' ww and ax.

Requires: python3 with opencv-python and numpy, and pdftoppm (poppler).
Run from the repo root:  python3 scripts/build-spin-pieces.py
"""
import json, subprocess, sys, tempfile
from pathlib import Path
import numpy as np, cv2

ROOT = Path(__file__).resolve().parent.parent
PDFS = ROOT / "docs" / "assets" / "docs" / "tech-packs"
SRC = str(ROOT / "docs" / "assets" / "img")
DEST = ROOT / "docs" / "toocute" / "spin" / "img"
DEST.mkdir(parents=True, exist_ok=True)
TMP = tempfile.mkdtemp(prefix="spin-pieces-")
W = OUT = CUT = TMP
for pdf in sorted(PDFS.glob("*.pdf")):                      # every page at 200 dpi, as <name>-<page>.png
    subprocess.run(["pdftoppm", "-r", "200", "-png", str(pdf), f"{TMP}/{pdf.stem}"], check=True)


# ───────────── drawn flats from the tech packs ─────────────
def load(name):
    im = cv2.imread(f"{W}/{name}", cv2.IMREAD_COLOR)
    return im


def garment_mask(im, seed, open_r):
    """Everything the page-white background cannot reach from the border, limited to the blob under `seed`."""
    h, w = im.shape[:2]
    white = (im.min(axis=2) > 236).astype(np.uint8)
    ff = white.copy()
    mask = np.zeros((h + 2, w + 2), np.uint8)
    # flood the background from every white border pixel
    for x in range(0, w, 7):
        for y in (0, h - 1):
            if ff[y, x] == 1:
                cv2.floodFill(ff, mask, (x, y), 2)
    for y in range(0, h, 7):
        for x in (0, w - 1):
            if ff[y, x] == 1:
                cv2.floodFill(ff, mask, (x, y), 2)
    solid = (ff != 2).astype(np.uint8)
    n, lab = cv2.connectedComponents(solid, connectivity=8)
    blob = (lab == lab[seed[1], seed[0]]).astype(np.uint8)
    assert lab[seed[1], seed[0]] != 0, "seed is on the background"
    if open_r:
        k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * open_r + 1, 2 * open_r + 1))
        core = cv2.morphologyEx(blob, cv2.MORPH_OPEN, k)
        n2, lab2, st, _ = cv2.connectedComponentsWithStats(core, connectivity=8)
        big = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
        core = (lab2 == big).astype(np.uint8)
        grow = cv2.dilate(core, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
        blob = blob & grow
    return blob


def crop_rgba(im, m, pad=3):
    ys, xs = np.where(m > 0)
    x0, x1, y0, y1 = xs.min() - pad, xs.max() + pad + 1, ys.min() - pad, ys.max() + pad + 1
    x0, y0 = max(0, x0), max(0, y0)
    a = cv2.GaussianBlur((m[y0:y1, x0:x1] * 255).astype(np.uint8), (0, 0), 0.8)
    rgba = np.dstack([im[y0:y1, x0:x1], a])
    return rgba, (x0, y0)


def save(rgba, name, max_side=960):
    h, w = rgba.shape[:2]
    s = min(1.0, max_side / max(h, w))
    if s < 1:
        # premultiply so the page white outside the shape does not bleed into the edge when scaling down
        f = rgba.astype(np.float32)
        a = f[..., 3:4] / 255
        f[..., :3] *= a
        f = cv2.resize(f, (round(w * s), round(h * s)), interpolation=cv2.INTER_AREA)
        a = np.clip(f[..., 3:4] / 255, 1e-6, 1)
        f[..., :3] = np.clip(f[..., :3] / a, 0, 255)
        rgba = f.round().astype(np.uint8)
    cv2.imwrite(f"{OUT}/{name}.png", rgba)
    print(name, rgba.shape[1], rgba.shape[0])


# ---------- True Love Mock Neck (S/M drawing) ----------
im = load("mohair-mock-neck-sizing-copy-1.png")
m = garment_mask(im, (1409, 1272), 8)
# the "front logo size" arrow runs over the chest: small, unattached black marks inside the knit are that arrow
inner = cv2.erode(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (25, 25)))
dark = ((im.max(axis=2) < 95) & (m > 0)).astype(np.uint8)
n, lab, st, _ = cv2.connectedComponentsWithStats(dark, connectivity=8)
kill = np.zeros_like(dark)
for i in range(1, n):
    x, y, w_, h_, area = st[i]
    if area < 2500 and max(w_, h_) < 90 and y < 1050 and x < 1400:
        comp = lab == i
        if inner[comp].mean() > 0.5:
            kill[comp] = 1
pts = np.array([[st[i][0] + st[i][2] / 2, st[i][1] + st[i][3] / 2] for i in range(1, n) if kill[lab == i].any()], np.float32)
vx, vy, x0, y0 = cv2.fitLine(pts, cv2.DIST_L2, 0, .01, .01).ravel()
yy, xx = np.mgrid[0:im.shape[0], 0:im.shape[1]]
off = np.abs((xx - x0) * vy - (yy - y0) * vx)
along = (xx - x0) * vx + (yy - y0) * vy
t = (pts - [x0, y0]) @ [vx, vy]
rim = cv2.erode(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17)))
kill |= ((off < 9) & (along > t.min() - 140) & (along < t.max() + 30) & (dark > 0) & (rim > 0)).astype(np.uint8)
print("mock neck marks removed:", int(kill.sum()))
kill = cv2.dilate(kill, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
im2 = cv2.inpaint(im, kill * 255, 9, cv2.INPAINT_TELEA)
rgba, _ = crop_rgba(im2, m)
save(rgba, "mock-neck")

# ---------- Loose Straight Cargos (front) ----------
im = load("new-cargo-pants-valentines-day-copy-1.png")
m = garment_mask(im, (1018, 909), 9)
f = im.astype(np.int16)
lum, sat = f.mean(axis=2), f.max(axis=2) - f.min(axis=2)
inner = cv2.erode(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (31, 31)))
fab = np.median(im[(inner > 0) & (sat < 12) & (lum > 30) & (lum < 70)], axis=0)
print("cargo fabric", fab)
coloured = cv2.dilate((sat > 38).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
grey = ((lum > fab.mean() + 14) & (sat < 30) & (inner > 0) & (coloured == 0)).astype(np.uint8)
grey = cv2.dilate(grey, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
grey &= (lum > fab.mean() - 6).astype(np.uint8) & (1 - coloured)   # never paint over the black line work or the cord
im2 = im.copy(); im2[grey > 0] = fab
print("cargo annotation px:", int(grey.sum()))
rgba, _ = crop_rgba(im2, m)
save(rgba, "cargos")

# ---------- Sweater Vest w/ Buttons (front) ----------
im = load("knitted-military-vest-copy-1.png")
m = garment_mask(im, (1063, 835), 7)
ys, xs = np.where(m > 0); print("vest bbox", xs.min(), xs.max(), ys.min(), ys.max())
f = im.astype(np.int16); lum = f.mean(axis=2)
inner = cv2.erode(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
fabv = np.median(im[(cv2.erode(m, np.ones((41, 41), np.uint8)) > 0) & (lum > 14) & (lum < 60)], axis=0)
print("vest fabric", fabv)
dark = ((lum < fabv.mean() - 9) & (m > 0)).astype(np.uint8)
n, lab, st, _ = cv2.connectedComponentsWithStats(dark, connectivity=8)
cx = (xs.min() + xs.max()) / 2; top, bot = ys.min(), ys.max(); H = bot - top
kill = np.zeros_like(dark)
for i in range(1, n):
    x, y, w_, h_, area = st[i]
    yc = y + h_ / 2
    if area < 3000 and max(w_, h_) < 130 and top + .50 * H < yc < top + .70 * H and abs(x + w_ / 2 - cx) > 34:
        comp = lab == i
        if inner[comp].mean() > 0.3:
            kill[comp] = 1
kill = cv2.dilate(kill, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))) & inner
small = np.zeros_like(kill)
for i in range(1, n):
    if st[i][4] < 260 and kill[lab == i].any(): small[lab == i] = 1
yc = int(np.argmax(small.sum(axis=1))); print("vest chest line at", yc)
deep = cv2.erode(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (27, 27)))
band = np.zeros_like(kill); band[yc - 16:yc + 17, :] = 1
band &= deep; band[:, 1073 - 27:1073 + 28] = 0
kill |= band & (lum < fabv.mean() - 6).astype(np.uint8)
kill = cv2.dilate(kill, np.ones((3, 3), np.uint8)) & deep | kill
keepcol = (dark[yc - 40] & dark[yc + 40]).astype(np.uint8)                 # the button band's own upright lines run on through
keepcol = cv2.dilate(keepcol.reshape(1, -1), np.ones((1, 5), np.uint8)).ravel()
kill[yc - 30:yc + 31, keepcol > 0] = 0
im2 = im.copy(); im2[kill > 0] = fabv
print("vest annotation px:", int(kill.sum()))
rgba, _ = crop_rgba(im2, m)
save(rgba, "vest")

# ---------- Mesh shorts, three colourways (front) ----------
im = load("toocute-mesh-shorts-copy-1.png")
for name, seed in (("shorts-blue", (436, 700)), ("shorts-sunset", (436, 2800)), ("shorts-green", (436, 5200))):
    m = garment_mask(im, seed, 0)
    rgba, _ = crop_rgba(im, m)
    save(rgba, name)


# ───────────── flat-lay photos ─────────────
JOBS = [
    ("they-bury-us-tee", "they-bury-us/full/img-5354-2.jpg", (400, 240, 1050, 950)),
    ("tank-black", "toocute-tanks/full/img-5099-2-2.jpg", (550, 250, 820, 930)),
    ("tank-cream", "toocute-tanks/full/img-5114-2.jpg", (570, 240, 750, 860)),
]
for name, path, rect in JOBS:
    im = cv2.imread(f"{SRC}/{path}")
    mask = np.zeros(im.shape[:2], np.uint8)
    bg, fg = np.zeros((1, 65), np.float64), np.zeros((1, 65), np.float64)
    cv2.grabCut(im, mask, rect, bg, fg, 8, cv2.GC_INIT_WITH_RECT)
    m = ((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD)).astype(np.uint8)
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, k)
    n, lab, st, _ = cv2.connectedComponentsWithStats(m, connectivity=8)
    m = (lab == 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))).astype(np.uint8)
    # fill holes, then round off grass blades and sand grains along the edge
    inv = 1 - m; ff = inv.copy(); cv2.floodFill(ff, None, (0, 0), 2); m[ff == 1] = 1
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
    grass = name == "they-bury-us-tee"
    a = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 6.0 if grass else 3.0)
    m = (a > (0.62 if grass else 0.55)).astype(np.uint8)
    ys, xs = np.where(m > 0)
    x0, x1, y0, y1 = xs.min() - 4, xs.max() + 5, ys.min() - 4, ys.max() + 5
    alpha = cv2.GaussianBlur((m * 255).astype(np.uint8), (0, 0), 1.2)
    rgba = np.dstack([im, alpha])[y0:y1, x0:x1]
    h, w = rgba.shape[:2]; s = min(1.0, 960 / max(h, w))
    if s < 1: rgba = cv2.resize(rgba, (round(w * s), round(h * s)), interpolation=cv2.INTER_AREA)
    cv2.imwrite(f"{OUT}/{name}.png", rgba)
    print(name, rgba.shape[1], rgba.shape[0], "share of rect", round(m.sum() / (rect[2] * rect[3]), 2))


# ───────────── WebP files and the numbers spin.js needs ─────────────
OUT = str(DEST)
PIECES = [  # id, kind
    ("mock-neck", "top"), ("vest", "top"), ("they-bury-us-tee", "top"), ("tank-black", "top"), ("tank-cream", "top"),
    ("cargos", "bot"), ("shorts-blue", "bot"), ("shorts-sunset", "bot"), ("shorts-green", "bot"),
]
def run(row):
    best, bs, cs = 0, 0, -1
    for x in range(len(row) + 1):
        f = x < len(row) and row[x]
        if f and cs < 0: cs = x
        if not f and cs >= 0:
            if x - cs > best: best, bs = x - cs, cs
            cs = -1
    return bs, best
res = {}
for pid, kind in PIECES:
    im = cv2.imread(f"{CUT}/{pid}.png", cv2.IMREAD_UNCHANGED)
    cv2.imwrite(f"{OUT}/{pid}.webp", im, [cv2.IMWRITE_WEBP_QUALITY, 88])
    H, W = im.shape[:2]
    s = min(1, 220 / W); w, h = max(4, round(W * s)), max(4, round(H * s))
    sm = cv2.resize(im, (w, h), interpolation=cv2.INTER_AREA)
    on = sm[..., 3] > 128
    lab = cv2.cvtColor(sm[..., :3].astype(np.float32) / 255, cv2.COLOR_BGR2Lab)
    L, a, b = (float(np.median(lab[..., i][on])) for i in range(3))
    C, hue = float(np.hypot(a, b)), float(np.degrees(np.arctan2(b, a)))
    tone = cv2.cvtColor(np.float32([[[L, a, b]]]), cv2.COLOR_Lab2BGR)[0, 0]
    hexc = "#" + "".join(f"{int(round(max(0, min(1, v)) * 255)):02x}" for v in tone[::-1])
    o = dict(w=W, h=H, tone=hexc, L=round(L), C=round(C), ax=.5, dy=0.0)
    if C >= 8 and C <= 42 and L < 56 and 30 < hue < 100: o["earth"] = 1
    band = (.8, .93) if kind == "top" else (.02, .09)
    ws, cs = [], []
    for y in range(int(h * band[0]), min(h - 1, int(np.ceil(h * band[1]))) + 1):
        s0, l = run(on[y])
        if l > 2: ws.append(l / w); cs.append((s0 + l / 2) / w)
    width, ax = float(np.median(ws)), float(np.clip(np.median(cs), .2, .8))
    o["ax"] = round(ax, 3)
    if kind == "top":
        o["bw"] = round(float(np.clip(width, .38, .92)), 3)
        X = round(ax * (w - 1)); yh = h - 1
        while yh > 0 and not on[yh, X]: yh -= 1
        o["dy"] = round(float(np.clip(1 - (yh + 1) / h, 0, .15)), 3)
    else:
        o["ww"] = round(float(np.clip(width, .3, .95)), 3)
    res[pid] = o
    print(pid, o)
print(json.dumps(res, indent=1))
