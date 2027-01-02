#!/usr/bin/env python3
"""Cuts the "Spin a fit" pieces out of the shoot photos.

Each piece is a band of one photo with the background removed: a hat (top of the hat down to the neck), a top
(neck down to the hem or waist) or a bottom (waist down to the feet). The numbers in SPEC are shares of the photo,
measured by eye and then checked on a sheet of stacked figures (--sheet).

  f    photo under docs/assets/img, without the full/ folder
  hat: cx neck centre, yt top of the hat, yn where the neck is cut, hw head width
  top: cx neck centre, ys the shoulder line, yn where the neck is cut (just above it), ye where the top ends,
       hx centre of the hem, sw shoulder width
  bot: cx waist centre, yw the waist, sw the same model's shoulder width

Needs Pillow, numpy and opencv-python, and the subject cut-out tool built from scripts/subject-mask.swift
(swiftc -O scripts/subject-mask.swift -o <somewhere>/mask; it uses the Mac's Vision framework).

  python3 scripts/build-fit-pieces.py <path to mask tool> <work folder> [--sheet]

Writes docs/toocute/spin/fit/<id>.webp and docs/toocute/spin/fit.json (read by spin/models.js).
"""
import json, os, subprocess, sys
import numpy as np, cv2
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOP = "https://www.toocutecollections.com/shop/p/"
SPEC = json.load(open(os.path.join(ROOT, "scripts", "fit-pieces.json")))
OUT = os.path.join(ROOT, "docs", "toocute", "spin", "fit")
LONG = {"hat": 520, "top": 760, "bot": 900}   # longest side of a saved cut-out


def cutout(tool, work, f):
    src = os.path.join(ROOT, "docs", "assets", "img", f.replace("/", "/full/") + ".jpg")
    dst = os.path.join(work, f.replace("/", "__") + ".png")
    os.makedirs(work, exist_ok=True)
    if not os.path.exists(dst):
        subprocess.run([tool, src, dst], check=True, capture_output=True)
    return np.array(Image.open(dst).convert("RGBA"))


def largest(a):
    """Keep the biggest connected piece of the cut-out, so a hand or arm left hanging after the cut goes."""
    n, lab, stats, _ = cv2.connectedComponentsWithStats((a[:, :, 3] > 40).astype(np.uint8), 8)
    if n <= 2:
        return a
    keep = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    a = a.copy(); a[lab != keep, 3] = 0
    return a


def run_at(alpha_row, x):
    """The unbroken stretch of the cut-out on this row that holds column x, or the nearest one."""
    on = np.where(alpha_row > 40)[0]
    if not len(on):
        return None
    gaps = np.where(np.diff(on) > 1)[0]
    starts, ends = np.r_[on[0], on[gaps + 1]], np.r_[on[gaps], on[-1]]
    d = [0 if l <= x <= r else min(abs(x - l), abs(x - r)) for l, r in zip(starts, ends)]
    k = int(np.argmin(d))
    return int(starts[k]), int(ends[k])


def top_band(a, y0, y1, p, w, h):
    """A top from the neck cut to the hem. Above the shoulder line only the neck is kept, so hair and a raised arm
    beside it go. Below the hem the body is dropped but whatever hangs beside it (forearms, hands) is kept, so the
    arms are not sliced off at the hem."""
    sw = p["sw"] * w
    ys = int(round(p["ys"] * h))
    extra = int(min(h - y1, 0.9 * sw)) if p["ye"] < 0.995 and not p.get("noarms") else 0
    band = a[y0:y1 + extra].copy()
    cx = p["cx"] * w
    for y in range(y0, min(ys, y1)):
        row = band[y - y0, :, 3]
        keep = np.zeros_like(row)
        l, r = int(cx - 0.17 * sw), int(cx + 0.17 * sw)
        keep[max(0, l):r] = row[max(0, l):r]
        band[y - y0, :, 3] = keep
    hx = p.get("hx", p["cx"]) * w
    for y in range(y1, y1 + extra):
        r = run_at(band[y - y0, :, 3], hx)
        if r and r[0] <= hx + 0.45 * sw and r[1] >= hx - 0.45 * sw:
            band[y - y0, r[0]:r[1] + 1, 3] = 0
    return largest(band)


def build(tool, work):
    os.makedirs(OUT, exist_ok=True)
    out = {"hat": [], "top": [], "bot": []}
    for kind in out:
        for k, p in enumerate(SPEC[kind]):
            a = cutout(tool, work, p["f"]); h, w = a.shape[:2]
            if kind == "hat":
                y0, y1, unit, ax = p["yt"] * h, p["yn"] * h, p["hw"] * w, p["cx"] * w
            elif kind == "top":
                y0, y1, unit, ax = p["yn"] * h, p["ye"] * h, p["sw"] * w, p["cx"] * w
            else:
                y0, y1, unit, ax = p["yw"] * h, h, p["sw"] * w, p["cx"] * w
            y0, y1 = int(round(y0)), int(round(y1))
            if kind == "top":
                band = top_band(a, y0, y1, p, w, h)
            else:
                band = a[y0:y1].copy()
                if kind == "hat":
                    # Under the chin keep only the neck, so a collar or shoulders do not stick out past it.
                    hw = p["hw"] * w
                    for y in range(max(0, band.shape[0] - int(0.16 * hw)), band.shape[0]):
                        row = band[y, :, 3].copy(); band[y, :, 3] = 0
                        l, r = int(max(0, ax - 0.3 * hw)), int(ax + 0.3 * hw)
                        band[y, l:r, 3] = row[l:r]
                band = largest(band)
            cols = np.where(band[:, :, 3].max(axis=0) > 40)[0]; rows = np.where(band[:, :, 3].max(axis=1) > 40)[0]
            x0, x1 = int(cols[0]), int(cols[-1]) + 1
            yb = int(rows[-1]) + 1
            band = band[:yb, x0:x1]
            sc = min(1, LONG[kind] / max(band.shape[:2]))
            im = Image.fromarray(band).resize((max(1, round(band.shape[1] * sc)), max(1, round(band.shape[0] * sc))), Image.LANCZOS)
            pid = "%s-%02d" % (kind, k + 1)
            im.save(os.path.join(OUT, pid + ".webp"), quality=84, method=6)
            rec = {"id": pid, "n": p["n"], "m": p.get("m", ""), "w": im.width, "h": im.height,
                   "u": round(unit * sc, 1),                       # pixels per head width (hats) or shoulder width
                   "ax": round((ax - x0) * sc / im.width, 4)}      # where the neck or waist centre sits across the cut-out
            if p.get("u"): rec["url"] = SHOP + p["u"]
            if kind == "top":
                rec["hx"] = round((p.get("hx", p["cx"]) * w - x0) * sc / im.width, 4)
                rec["hy"] = round(min(1, (y1 - y0) * sc / im.height), 4)   # how far down the cut-out the hem sits
            out[kind].append(rec)
    json.dump(out, open(os.path.join(ROOT, "docs", "toocute", "spin", "fit.json"), "w"), indent=0, separators=(",", ":"))
    return out


HEAD, NECK_LAP, WAIST_LAP = 0.5, 0.06, 0.1   # keep in step with spin/models.js


def figure(out, hi, ti, bi, S=120):
    """The same stacking models.js does, for checking joins."""
    hat, top, bot = out["hat"][hi], out["top"][ti], out["bot"][bi]
    ims = {k: Image.open(os.path.join(OUT, x["id"] + ".webp")).convert("RGBA") for k, x in (("hat", hat), ("top", top), ("bot", bot))}
    sh, st, sb = HEAD * S / hat["u"], S / top["u"], S / bot["u"]
    hh, th, bh = hat["h"] * sh, top["h"] * top["hy"] * st, bot["h"] * sb
    W, H = int(S * 3.4), int(S * 5.6); cx = W / 2
    cv = Image.new("RGBA", (W, H), (240, 233, 223, 255))
    ty = hh - NECK_LAP * S; by = ty + th - WAIST_LAP * S
    hem = cx - top["ax"] * top["w"] * st + top["hx"] * top["w"] * st
    def put(im, s, x, y):
        im = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS); cv.alpha_composite(im, (int(round(x)), int(round(y))))
    put(ims["bot"], sb, hem - bot["ax"] * bot["w"] * sb, by)
    put(ims["top"], st, cx - top["ax"] * top["w"] * st, ty)
    put(ims["hat"], sh, cx - hat["ax"] * hat["w"] * sh, 0)
    return cv.convert("RGB")


if __name__ == "__main__":
    tool, work = sys.argv[1], sys.argv[2]
    out = build(tool, work)
    print({k: len(v) for k, v in out.items()})
    if "--sheet" in sys.argv:
        nt, nh, nb = len(out["top"]), len(out["hat"]), len(out["bot"])
        figs = [figure(out, i % nh, i, i % nb) for i in range(nt)] + [figure(out, i, (i * 5 + 2) % nt, (i + 3) % nb) for i in range(nh)] + [figure(out, (i + 1) % nh, (i * 3 + 1) % nt, i) for i in range(nb)]
        per = 10; fw, fh = figs[0].size
        for s in range(0, len(figs), per):
            sheet = Image.new("RGB", (per * (fw + 6), fh), (60, 60, 60))
            for k, f in enumerate(figs[s:s + per]): sheet.paste(f, (k * (fw + 6), 0))
            sheet.save(os.path.join(work, "sheet%d.png" % (s // per)))
