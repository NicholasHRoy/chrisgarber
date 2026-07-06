#!/usr/bin/env node
// Builds optimized web assets + a JSON manifest from raw-media/ into site/assets + site/data.
// Requires: sips, ffmpeg, ffprobe, pdftoppm (all macOS-native or homebrew installs).

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(new URL(".", import.meta.url).pathname, "..");
const RAW = path.join(ROOT, "raw-media");
const SITE = path.join(ROOT, "site");
const IMG_OUT = path.join(SITE, "assets", "img");
const VIDEO_OUT = path.join(SITE, "assets", "video");
const DOC_OUT = path.join(SITE, "assets", "docs");
const DATA_OUT = path.join(SITE, "data");

const THUMB_MAX = 700;
const FULL_MAX = 1900;
const VIDEO_WIDTH = 640;
const VIDEO_MAX_SECONDS = 8;

const COLLECTIONS = [
  { slug: "collection-one", title: "Collection One", folder: "Collection One", category: "lookbook", blurb: "The debut drop — graphic tees shot studio-clean." },
  { slug: "let-it-go", title: "Let It Go", folder: "Let It Go Final Shots", category: "lookbook", blurb: "Final campaign shots for the Let It Go capsule." },
  { slug: "love-collection", title: "Love Collection", folder: "Love Collection by TooCute", category: "lookbook", blurb: "TooCute's Love Collection, final selects." },
  { slug: "pure-bliss-hats", title: "Pure Bliss Hats", folder: "Pure Bliss Hats Final Shots", category: "lookbook", blurb: "Headwear from the Pure Bliss line." },
  { slug: "self-care", title: "Self Care", folder: "Self Care Final Shots", category: "lookbook", blurb: "Self Care hoodies — campaign board and product shots." },
  { slug: "they-bury-us", title: "They Bury Us", folder: "They Bury Us Final Shots", category: "lookbook", blurb: "Final shots from the They Bury Us collection." },
  { slug: "toocute-beanies", title: "TooCute Beanies", folder: "TooCute Beanies", category: "lookbook", blurb: "Beanies from the TooCute line." },
  { slug: "toocute-tanks", title: "TooCute Tank Tops", folder: "TooCute Tank Tops Shots", category: "lookbook", blurb: "Tank tops from the TooCute line." },
  { slug: "unown-tees", title: "Unown Tee's", folder: "Unown Tee_s Shots", category: "lookbook", blurb: "The Unown Tee's collection." },
  { slug: "we-can-talk", title: "We Can Talk", folder: "We Can Talk Final Shots", category: "lookbook", blurb: "Final shots from We Can Talk." },
  { slug: "cut-n-sew", title: "Cut N Sew", folder: "Cut N Sew", category: "process", blurb: "In the studio — patternmaking, cutting, and sewing." },
  { slug: "fashion-shows", title: "Fashion Shows", folder: "Fashion Shows", category: "show", blurb: "On the runway." },
  { slug: "tech-packs", title: "Tech Packs", folder: "Tech Packs for designs", category: "tech", blurb: "Technical design docs — specs, sizing, and construction detail." },
];

const IMAGE_EXT = new Set([".jpg", ".jpeg", ".png", ".heic"]);
const VIDEO_EXT = new Set([".mov", ".mp4"]);
const PDF_EXT = new Set([".pdf"]);
const PDF_MAX_COPY_BYTES = 25 * 1024 * 1024; // don't ship huge PDFs into the site bundle

function run(cmd, args) {
  execFileSync(cmd, args, { stdio: ["ignore", "pipe", "pipe"] });
}

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}

function naturalCompare(a, b) {
  const re = /(\d+)|(\D+)/g;
  const ax = a.match(re) || [];
  const bx = b.match(re) || [];
  const len = Math.max(ax.length, bx.length);
  for (let i = 0; i < len; i++) {
    const an = ax[i] ?? "";
    const bn = bx[i] ?? "";
    if (an === bn) continue;
    const aNum = /^\d+$/.test(an);
    const bNum = /^\d+$/.test(bn);
    if (aNum && bNum) return Number(an) - Number(bn);
    return an < bn ? -1 : 1;
  }
  return 0;
}

function slugifyBasename(filename) {
  const base = path.parse(filename).name;
  return base
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "item";
}

function getYear(inputPath) {
  try {
    const raw = execFileSync("mdls", ["-name", "kMDItemContentCreationDate", "-raw", inputPath]).toString().trim();
    const d = new Date(raw);
    if (!isNaN(d.getTime()) && d.getFullYear() > 1990) return d.getFullYear();
  } catch {
    // fall through
  }
  const stat = fs.statSync(inputPath);
  const fallback = stat.birthtime && stat.birthtime.getTime() > 0 ? stat.birthtime : stat.mtime;
  return fallback.getFullYear();
}

function buildImage(inputPath, outDir, baseName) {
  ensureDir(path.join(outDir, "thumb"));
  ensureDir(path.join(outDir, "full"));
  const thumbPath = path.join(outDir, "thumb", `${baseName}.jpg`);
  const fullPath = path.join(outDir, "full", `${baseName}.jpg`);
  run("sips", ["-s", "format", "jpeg", "-s", "formatOptions", "78", "--resampleHeightWidthMax", String(THUMB_MAX), inputPath, "--out", thumbPath]);
  run("sips", ["-s", "format", "jpeg", "-s", "formatOptions", "84", "--resampleHeightWidthMax", String(FULL_MAX), inputPath, "--out", fullPath]);
  return {
    type: "image",
    thumb: path.relative(SITE, thumbPath),
    full: path.relative(SITE, fullPath),
  };
}

function probeDuration(inputPath) {
  try {
    const out = execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", inputPath]).toString().trim();
    return parseFloat(out) || 0;
  } catch {
    return 0;
  }
}

function buildVideo(inputPath, outDir, baseName) {
  ensureDir(path.join(VIDEO_OUT, path.basename(outDir)));
  const videoDir = path.join(VIDEO_OUT, path.basename(outDir));
  ensureDir(videoDir);
  ensureDir(path.join(outDir, "poster"));
  const clipPath = path.join(videoDir, `${baseName}.mp4`);
  const posterPath = path.join(outDir, "poster", `${baseName}.jpg`);

  const duration = probeDuration(inputPath);
  const clipLen = Math.min(VIDEO_MAX_SECONDS, duration || VIDEO_MAX_SECONDS);
  const start = duration > VIDEO_MAX_SECONDS + 1 ? 1 : 0;

  run("ffmpeg", [
    "-y", "-ss", String(start), "-i", inputPath,
    "-t", String(clipLen),
    "-vf", `scale=${VIDEO_WIDTH}:-2`,
    "-an", "-c:v", "libx264", "-crf", "29", "-preset", "veryfast",
    "-movflags", "+faststart", clipPath,
  ]);
  run("ffmpeg", [
    "-y", "-ss", String(start), "-i", inputPath,
    "-frames:v", "1", "-vf", `scale=${VIDEO_WIDTH}:-2`, posterPath,
  ]);

  return {
    type: "video",
    clip: path.relative(SITE, clipPath),
    poster: path.relative(SITE, posterPath),
  };
}

function buildPdf(inputPath, outDir, baseName, slug) {
  ensureDir(path.join(outDir, "thumb"));
  ensureDir(path.join(outDir, "full"));
  const prefix = path.join(outDir, "full", `${baseName}-pdfpage`);
  run("pdftoppm", ["-jpeg", "-r", "110", "-f", "1", "-l", "1", inputPath, prefix]);
  const rendered = fs.readdirSync(path.join(outDir, "full")).find((f) => f.startsWith(`${baseName}-pdfpage`));
  if (!rendered) return null;
  const fullPath = path.join(outDir, "full", `${baseName}.jpg`);
  fs.renameSync(path.join(outDir, "full", rendered), fullPath);
  const thumbPath = path.join(outDir, "thumb", `${baseName}.jpg`);
  run("sips", ["-s", "format", "jpeg", "-s", "formatOptions", "78", "--resampleHeightWidthMax", String(THUMB_MAX), fullPath, "--out", thumbPath]);

  let file = null;
  const size = fs.statSync(inputPath).size;
  if (size <= PDF_MAX_COPY_BYTES) {
    ensureDir(path.join(DOC_OUT, slug));
    const docPath = path.join(DOC_OUT, slug, `${baseName}.pdf`);
    fs.copyFileSync(inputPath, docPath);
    file = path.relative(SITE, docPath);
  }

  return {
    type: "pdf",
    thumb: path.relative(SITE, thumbPath),
    full: path.relative(SITE, fullPath),
    file,
  };
}

function main() {
  ensureDir(IMG_OUT);
  ensureDir(VIDEO_OUT);
  ensureDir(DOC_OUT);
  ensureDir(DATA_OUT);

  const allItems = [];

  for (const col of COLLECTIONS) {
    const folderPath = path.join(RAW, col.folder);
    if (!fs.existsSync(folderPath)) {
      console.warn(`! missing folder for ${col.slug}: ${folderPath}`);
      continue;
    }
    const files = fs
      .readdirSync(folderPath)
      .filter((f) => !f.startsWith("."))
      .sort(naturalCompare);

    const outDir = path.join(IMG_OUT, col.slug);
    const usedNames = new Set();

    for (const file of files) {
      const inputPath = path.join(folderPath, file);
      if (!fs.statSync(inputPath).isFile()) continue;
      const ext = path.extname(file).toLowerCase();
      let base = slugifyBasename(file);
      while (usedNames.has(base)) base = `${base}-x`;
      usedNames.add(base);

      process.stdout.write(`[${col.slug}] ${file} -> ${base} ... `);
      try {
        let item = null;
        if (IMAGE_EXT.has(ext)) {
          item = buildImage(inputPath, outDir, base);
        } else if (VIDEO_EXT.has(ext)) {
          item = buildVideo(inputPath, outDir, base);
        } else if (PDF_EXT.has(ext)) {
          item = buildPdf(inputPath, outDir, base, col.slug);
        } else {
          console.log("skip (unsupported)");
          continue;
        }
        if (item) {
          item.year = getYear(inputPath);
          item.collectionSlug = col.slug;
          item.collectionTitle = col.title;
          item.category = col.category;
          item.alt = `${col.title} — ${path.parse(file).name}`;
          allItems.push(item);
          console.log(`ok (${item.year})`);
        }
      } catch (err) {
        console.log(`FAILED: ${err.message}`);
      }
    }
  }

  const byYear = new Map();
  for (const item of allItems) {
    if (!byYear.has(item.year)) byYear.set(item.year, []);
    byYear.get(item.year).push(item);
  }

  // within a year, keep collections grouped together rather than interleaved
  const collectionOrder = COLLECTIONS.map((c) => c.slug);
  for (const items of byYear.values()) {
    items.sort((a, b) => collectionOrder.indexOf(a.collectionSlug) - collectionOrder.indexOf(b.collectionSlug));
  }

  const years = [...byYear.keys()].sort((a, b) => b - a);
  const timeline = years.map((year) => ({
    year,
    items: byYear.get(year),
    collections: [...new Set(byYear.get(year).map((i) => i.collectionTitle))],
  }));

  fs.writeFileSync(path.join(DATA_OUT, "timeline.json"), JSON.stringify(timeline, null, 2));
  console.log(`\nWrote timeline manifest: ${years.length} years (${years[years.length - 1]}–${years[0]}), ${allItems.length} items.`);
}

main();
