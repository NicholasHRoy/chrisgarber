# chrisgarber

Chris Garber's portfolio site, deployed via Netlify (kept separate from
nicholasroy.me — see note below).

- `docs/` — the static site (Netlify publish directory, set in `netlify.toml`)
- `scripts/build-media.mjs` — regenerates `docs/assets` + `docs/data/media.json` from `raw-media/`
- `raw-media/` — original source photos/videos/PDFs (gitignored, local only)
- `docs/toocute/spin/` — the "Spin a fit" wheels on the TooCute page: `spin.js`, `spin.css`, and the cut-out pieces in `img/`
- `scripts/build-spin-pieces.py` — remakes those cut-outs from the tech-pack PDFs and flat-lay photos already in `docs/assets`
- `SPIN-A-FIT.md` — handoff notes on the wheels: how they work, how to add a piece, what to watch for

> Not hosted on GitHub Pages: this account's user site (`nicholashroy.github.io`)
> has `nicholasroy.me` as its custom domain, and GitHub Pages redirects the
> *entire* `nicholashroy.github.io` hostname to that domain — including project
> pages like `nicholashroy.github.io/chrisgarber/`. Netlify avoids the conflict
> entirely with its own URL.

To rebuild the site after adding/changing files in `raw-media/`:

```bash
node scripts/build-media.mjs
```
