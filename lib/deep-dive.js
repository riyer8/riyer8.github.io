import fs from "node:fs";
import path from "node:path";

/**
 * Deep Dives entries — direct-link-only (/deep-dive, /deep-dive/<slug>).
 *
 * One MDX file per article in content/deep-dive/, named <slug>.mdx,
 * exporting its frontmatter:
 *
 *   export const frontmatter = {
 *     title: "my piece",
 *     date: "2026-12-28",
 *     description: "one line for the card + article dek",
 *     image: "/places/coffeeshop.jpg",
 *     imageAlt: "sample image: a coffee shop",
 *   };
 *
 * Dropping a new file in content/deep-dive/ is the whole workflow: the
 * grid and generateStaticParams pick it up automatically (this module
 * scans the folder at build time; the article page dynamically imports
 * `@/content/deep-dive/${slug}.mdx`). Files starting with "_" (like
 * _template.mdx) are ignored — the slug pattern below excludes them.
 * See content/deep-dive/README.md for the full syntax cheat sheet.
 *
 * Direct-link only: nothing here may be imported by the sitemap, llms
 * route, nav, or command palette. Pages are noindex with no canonical.
 */

const CONTENT_DIR = path.join(process.cwd(), "content", "deep-dive");
const SLUG_FILE = /^([a-z0-9-]+)\.mdx$/;

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const formatDate = (iso) => {
  const match = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return String(iso || "");
  const month = MONTHS[Number(match[2]) - 1];
  if (!month) return String(iso || "");
  return `${month} ${Number(match[3])}, ${match[1]}`;
};

/** Parse one JS string literal ("…", '…', or `…`) without evaluating it. */
const parseStringLiteral = (literal) => {
  const quote = literal[0];
  const inner = literal.slice(1, -1);
  if (quote === '"') {
    try {
      return JSON.parse(literal);
    } catch {
      return inner;
    }
  }
  return inner.replace(/\\(.)/g, "$1");
};

/**
 * Read the `export const frontmatter = { … }` block out of an MDX file.
 * Values must be plain string literals (the README says so); anything
 * else is ignored rather than evaluated.
 */
const parseFrontmatter = (source) => {
  const block = String(source || "").match(
    /export\s+const\s+frontmatter\s*=\s*\{([\s\S]*?)\}\s*;/
  );
  const meta = {};
  if (!block) return meta;
  const pair =
    /([A-Za-z][A-Za-z0-9_-]*)\s*:\s*("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)/g;
  let match;
  while ((match = pair.exec(block[1])) !== null) {
    meta[match[1]] = parseStringLiteral(match[2]);
  }
  return meta;
};

/**
 * All deep dives, newest first — the CRA deepDiveData order
 * (`b.dateIso.localeCompare(a.dateIso)`).
 */
export function listDeepDives() {
  let files;
  try {
    files = fs.readdirSync(CONTENT_DIR);
  } catch {
    return [];
  }
  return files
    .map((file) => {
      const match = file.match(SLUG_FILE);
      if (!match) return null;
      const slug = match[1];
      const meta = parseFrontmatter(
        fs.readFileSync(path.join(CONTENT_DIR, file), "utf8")
      );
      return {
        slug,
        title: meta.title || slug.replace(/-/g, " "),
        date: formatDate(meta.date),
        dateIso: meta.date || "",
        description: meta.description || "",
        image: meta.image || "",
        imageAlt: meta.imageAlt || "",
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.dateIso.localeCompare(a.dateIso));
}

export function getDeepDiveBySlug(slug) {
  return listDeepDives().find((entry) => entry.slug === slug) || null;
}
