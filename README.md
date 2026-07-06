# chrisgarber

Chris Garber's portfolio site. Live at: <https://nicholashroy.github.io/chrisgarber/>

- `docs/` — the static site (served via GitHub Pages)
- `scripts/build-media.mjs` — regenerates `docs/assets` + `docs/data/media.json` from `raw-media/`
- `raw-media/` — original source photos/videos/PDFs (gitignored, local only)

To rebuild the site after adding/changing files in `raw-media/`:

```bash
node scripts/build-media.mjs
```
