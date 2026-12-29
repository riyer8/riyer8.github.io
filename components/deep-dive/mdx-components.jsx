import { Children, isValidElement } from "react";

/**
 * MDX component mapping for Deep Dive articles — the Next/MDX port of
 * CRA src/pages/deep-dive/markdown.js (marked + DOMPurify + :::
 * directives). Wired globally via next-site/mdx-components.jsx
 * (useMDXComponents), so articles use <Callout>, <Aside>, … with no
 * imports. Class names are the CRA dd-* hooks; ArticleShell.css styles
 * them.
 *
 * Differences from CRA, by design of MDX/remark-gfm:
 * - :::directives become JSX components (below).
 * - Footnotes are remark-gfm's: refs/notes/backlinks generated, styled
 *   to match, preview tooltip added client-side by ArticleShell.
 * - ==highlight== needs lib/remark-highlight.mjs in next.config.
 * - Raw HTML/JSX in an article is escaped to literal text by
 *   lib/remark-escape-raw-html.mjs (CRA parity); only the six
 *   directive components below render. Link/image URLs still get the
 *   CRA safeUrl treatment below.
 */

const slugify = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "section";

const textOf = (node) => {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement(node)) return textOf(node.props.children);
  return "";
};

/** Only http(s), mailto/tel (links), root-relative, relative, and #hash. */
const safeUrl = (href, { image = false } = {}) => {
  const url = String(href || "").trim();
  if (!url) return null;
  if (/^(https?:)?\/\//i.test(url)) return url;
  if (!image && /^(mailto|tel):/i.test(url)) return url;
  if (/^[/#.]/.test(url) && !/^\/\//.test(url)) return url;
  if (/^[a-z0-9][a-z0-9\-._~!$&'()*+,;=:@%]*$/i.test(url) && !url.includes(":"))
    return url;
  return null;
};

const makeHeading = (level) => {
  const Heading = ({ id, children, className: _ignored, ...props }) => {
    // remark-gfm's generated notes heading: CRA showed a plain visible
    // "notes" h2 with no anchor; CSS swaps the visible text.
    if (id === "footnote-label") {
      return (
        <h2 id={id} className="dd-h2 dd-notes__title" {...props}>
          {children}
        </h2>
      );
    }
    // Ids come from lib/remark-highlight.mjs (slugified + deduped);
    // slugify here as a fallback so anchors work without the plugin.
    const headingId = id || slugify(textOf(children));
    const Tag = `h${level}`;
    return (
      <Tag id={headingId} className={`dd-h${level}`} {...props}>
        <a
          className="dd-heading-anchor"
          href={`#${headingId}`}
          aria-label="Link to this section"
        >
          #
        </a>
        {children}
      </Tag>
    );
  };
  return Heading;
};

const DeepDiveLink = ({ href, title, children, ...props }) => {
  const url = safeUrl(href);
  if (!url) return <>{children}</>;
  if (/^(https?:)?\/\//i.test(url)) {
    return (
      <a
        href={url}
        title={title}
        target="_blank"
        rel="noopener noreferrer"
        className="dd-link dd-link--external"
        {...props}
      >
        {children}
        <span className="dd-link__icon" aria-hidden="true">
          ↗
        </span>
      </a>
    );
  }
  return (
    <a href={url} title={title} className="dd-link" {...props}>
      {children}
    </a>
  );
};

const DeepDiveImage = ({ src, alt = "", title, ...props }) => {
  const url = safeUrl(src, { image: true });
  if (!url) return <>{alt}</>;
  // ![alt](src "caption") -> figure with plain-text caption (CRA parity).
  if (title) {
    return (
      <figure className="dd-figure">
        {/* eslint-disable-next-line @next/next/no-img-element -- authored MDX image */}
        <img src={url} alt={alt} loading="lazy" decoding="async" {...props} />
        <figcaption>{title}</figcaption>
      </figure>
    );
  }
  /* eslint-disable-next-line @next/next/no-img-element -- authored MDX image */
  return <img src={url} alt={alt} loading="lazy" decoding="async" {...props} />;
};

/**
 * A titled image renders as <figure> inside MDX's <p>; unwrap it
 * (CRA did the same string surgery). Everything else is a plain <p>,
 * so a bare image stays .dd-article__body > p > img for zoom.
 */
const DeepDiveParagraph = ({ children, ...props }) => {
  const arr = Children.toArray(children);
  const only = arr.length === 1 ? arr[0] : null;
  if (isValidElement(only) && only.type === DeepDiveImage && only.props.title) {
    return <>{children}</>;
  }
  return <p {...props}>{children}</p>;
};

const CALLOUT_COLORS = new Set(["teal", "amber", "rose", "neutral"]);

/** :::callout teal|amber|rose|neutral — unknown colors go neutral. */
export const Callout = ({ color = "neutral", children }) => {
  const tone = CALLOUT_COLORS.has(String(color).toLowerCase())
    ? String(color).toLowerCase()
    : "neutral";
  return <aside className={`dd-callout dd-callout--${tone}`}>{children}</aside>;
};

/** :::aside / :::sidenote, with the auto "sidenote" label. */
export const Aside = ({ children }) => (
  <aside className="dd-aside">
    <span className="dd-aside__label">sidenote</span>
    {children}
  </aside>
);

/** :::quote — blockquote styling, accent border, serif italic. */
export const Quote = ({ children }) => (
  <blockquote className="dd-quote">{children}</blockquote>
);

/** :::sources — adds the exact lowercase "sources" heading. */
export const Sources = ({ children }) => (
  <section className="dd-sources">
    <h2 className="dd-h2">sources</h2>
    {children}
  </section>
);

/**
 * :::figure — <Figure src alt>caption markdown</Figure>, or wrap an
 * image + caption as children. Caption may contain formatting/links.
 */
export const Figure = ({ src, alt = "", caption, children }) => {
  const url = src ? safeUrl(src, { image: true }) : null;
  if (src && !url) return <>{children}</>;
  return (
    <figure className="dd-figure">
      {url ? (
        /* eslint-disable-next-line @next/next/no-img-element -- authored MDX image */
        <img src={url} alt={alt} loading="lazy" decoding="async" />
      ) : null}
      {caption || children ? (
        <figcaption>{caption || children}</figcaption>
      ) : null}
    </figure>
  );
};

/** :::animate — fades/rises in on scroll (ArticleShell reveal). */
export const Animate = ({ children }) => (
  <div className="dd-animate">{children}</div>
);

export const mdxComponents = {
  h1: makeHeading(1),
  h2: makeHeading(2),
  h3: makeHeading(3),
  h4: makeHeading(4),
  a: DeepDiveLink,
  img: DeepDiveImage,
  p: DeepDiveParagraph,
  // GFM table wrapped for x-scroll; alignment styles pass through.
  table: ({ children, ...props }) => (
    <div className="dd-table-wrap">
      <table {...props}>{children}</table>
    </div>
  ),
  // Fenced code: no highlighting, language class kept (CRA parity).
  pre: ({ children, ...props }) => (
    <pre className="dd-code" {...props}>
      {children}
    </pre>
  ),
  code: ({ children, ...props }) => <code {...props}>{children}</code>,
  // ==highlight== arrives as <mark> from lib/remark-highlight.mjs;
  // a literal <mark> in MDX gets the same styling.
  mark: ({ children, ...props }) => (
    <mark className="dd-highlight" {...props}>
      {children}
    </mark>
  ),
  Callout,
  Aside,
  Quote,
  Sources,
  Figure,
  Animate,
};

export default mdxComponents;
