# ramya iyer

https://riyer8.github.io

Next.js (App Router) + MDX, static export to GitHub Pages.
Migrated from Create React App on Dec 28, 2026 with full parity
(fonts, colors, animations, hidden features preserved).

## Run it

```bash
npm install
npm run dev     # preview at http://localhost:3000
```

## Build + check

```bash
npm run build   # static export to out/ (69 pages)
npm test        # parity checks against out/ (routes, sitemap, copy, noindex)
```

## Deploy

Same flow as before, publishing the static export:

```bash
npm run deploy  # builds, then gh-pages publishes out/
```

Static export means no server image optimization on GitHub Pages.
Moving hosting to Vercel later would unlock `next/image` optimization
and ISR without code changes beyond removing `output: "export"`.

## Where things live

- `app/` — routes: `/`, `/ramya/`, `/recent-reads/` (+ 59 detail pages),
  `/deep-dive/` (direct-link only, noindex, not in sitemap), 404, sitemap
- `content/deep-dive/` — one `.mdx` file per deep dive; see its README
- `components/` — home, about, bookshelf, chrome (now card, command
  palette, seasonal background, footer), deep-dive, theme
- `lib/` — bookshelf data/utils, site metadata, deep-dive registry
- `public/` — places/profile/intro images, llms.txt, robots.txt
