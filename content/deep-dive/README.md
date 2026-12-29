# Deep Dives — how to write one

Direct-link-only pages: `/deep-dive` (grid) and `/deep-dive/<slug>`
(article). Nothing here is in the nav, homepage, command palette,
changelog, llms.txt, or sitemap, and every page is `noindex` with no
canonical. The static export still writes real HTML files for them, so
direct links work after deploy.

## Add an article (the whole workflow)

1. Copy `content/deep-dive/_template.mdx` to
   `content/deep-dive/<your-slug>.mdx`. The filename is the URL slug —
   lowercase letters, numbers, hyphens.
2. Fill in the frontmatter and write MDX (markdown + the components
   below; no imports needed).
3. Done. The grid card, the article route, and the prerendered hidden
   route all pick the file up automatically. Newest `date` first.

Files starting with `_` (like `_template.mdx`) are ignored.

## Frontmatter

Each article starts with a `frontmatter` export — plain string values
in double quotes:

```mdx
export const frontmatter = {
  title: "your title here",
  date: "2026-12-28",
  description: "one line for the card and the top of the article",
  image: "/places/coffeeshop.jpg",
  imageAlt: "describe the card image",
};
```

Put card/article images in `public/` and reference them root-relative
(`/places/...`). External `https://` image URLs also work. Missing
title falls back to the slug with hyphens as spaces.

## Markdown cheat sheet

Everything standard works: `##`–`####` headings (start at `##`, the
title is the h1; headings get hover anchor links), **bold**, *italic*,
***both***, ~~strikethrough~~, `inline code`, links (external ones get
↗ and open in a new tab), nested ordered/unordered lists, task lists
(`- [x]`), blockquotes (`>`), horizontal rules (`---`), tables, and
fenced code blocks (```` ```js ````).

Unlike the old CRA renderer, raw HTML/JSX in an article now renders
(it's MDX) — these are your own files, so that's a feature; just don't
paste untrusted markup. Link and image URLs are still scheme-checked
(`javascript:`/`data:` degrade to plain text).

Extras:

- Highlight: `==text==`
- Footnotes: `claim.[^id]` in the text, `[^id]: the note` anywhere
  (usually the bottom). Numbered automatically in order of first use,
  collected under a "notes" heading with backlinks; hovering/focusing
  the number previews the note.
- Image with caption, either way:
  ```mdx
  <Figure src="/places/shizen.jpg" alt="a plate of sushi">
  *caption, may contain [links](https://example.com)*
  </Figure>
  ```
  or `![alt](/places/shizen.jpg "plain caption")` for a plain-text
  caption. A bare `![alt](src)` renders without a caption. Clicking a
  figure image zooms it.
- Colored callout boxes:
  ```mdx
  <Callout color="teal">

  the takeaway

  </Callout>
  ```
  Colors: `teal`, `amber`, `rose`, `neutral` (unknown → neutral).
  Keep blank lines inside the tags so the markdown parses.
- Sidenote: `<Aside>…</Aside>` (adds the "sidenote" label)
- Quote block: `<Quote>…</Quote>`
- Sources section (adds the "sources" heading): `<Sources>…</Sources>`
- Scroll animation: `<Animate>…</Animate>` fades/rises in on scroll.
  Callouts, figures, tables, code blocks, quotes, and `##` headings
  already animate in gently on their own; all of it turns off under
  `prefers-reduced-motion`.

Components nest (an `<Animate>` can wrap a `<Callout>`).

## Files

- `content/deep-dive/*.mdx` — the articles (samples + `_template`)
- `lib/deep-dive.js` — auto-loads content, parses frontmatter
- `lib/remark-highlight.mjs` — `==highlight==` + heading ids (wired in
  `next.config.mjs` next to remark-gfm)
- `components/deep-dive/mdx-components.jsx` — markdown element mapping
  + Callout/Aside/Quote/Sources/Figure/Animate
- `components/deep-dive/DeepDiveIndex.jsx/.css` — the grid
- `components/deep-dive/ArticleShell.jsx/.css` — article layout,
  progress bar, reveal, image zoom, footnote previews
- `app/deep-dive/page.jsx`, `app/deep-dive/[slug]/page.jsx` — routes
  (static params from the content folder; unknown slugs 404)
