import bookshelfData from "./data/bookshelfData.js";
import { titleToSlug } from "./bookshelfUtils.js";
// Inlined exact values/helpers from CRA src/seo/siteMetadata.js +
// src/seo/pageMetadata.js (person/website/breadcrumb schemas), so this
// module stays importable from Next server code (generateMetadata,
// sitemap) without pulling the client usePageMetadata hook. Person
// schema deliberately has no sameAs (parity inventory §1).
const SITE = {
  name: "Ramya Iyer",
  shortName: "ramya iyer",
  url: "https://riyer8.github.io",
  language: "en",
  description: "Ramya Iyer.",
  bookshelfDescription:
    "Ramya Iyer's recent reads: essays, books, and reading notes she keeps coming back to.",
};

const canonicalUrl = (pathname = "/") => {
  const normalizedPath =
    pathname === "/" ? "/" : `/${pathname.replace(/^\/+|\/+$/g, "")}/`;
  return `${SITE.url}${normalizedPath}`;
};

const personSchema = {
  "@type": "Person",
  "@id": `${SITE.url}/#person`,
  name: SITE.name,
  alternateName: SITE.shortName,
  url: `${SITE.url}/`,
  description: SITE.description,
};

const websiteSchema = {
  "@type": "WebSite",
  "@id": `${SITE.url}/#website`,
  url: `${SITE.url}/`,
  name: SITE.shortName,
  description: SITE.description,
  author: { "@id": `${SITE.url}/#person` },
  inLanguage: SITE.language,
};

const makeBreadcrumbSchema = (items) => ({
  "@type": "BreadcrumbList",
  itemListElement: items.map((item, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name: item.name,
    ...(item.path ? { item: canonicalUrl(item.path) } : {}),
  })),
});

const cleanExcerpt = (value = "") =>
  value
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/:::[a-z]*/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/[#*_>`~]/g, "")
    .replace(/\s+/g, " ")
    .trim();

// Truncate at a word boundary (with an ellipsis) instead of slicing
// mid-word at the character limit.
const truncateAtWord = (text, maxLength = 160) => {
  if (text.length <= maxLength) return text;
  const cut = text.slice(0, maxLength - 1);
  const lastSpace = cut.lastIndexOf(" ");
  const head = (lastSpace > 0 ? cut.slice(0, lastSpace) : cut)
    .replace(/[\s.,;:!?-]+$/, "");
  return `${head}…`;
};

export const itemDescription = (item) => {
  if (!item) return SITE.bookshelfDescription;
  const intro = `Ramya Iyer's reading notes on “${item.title}”${item.author ? ` by ${item.author}` : ""}.`;
  // Fall back to the entry's own notes text rather than shipping the
  // boilerplate intro alone when there is no tldr/thoughts.
  const detail = cleanExcerpt(item.tldr || item.thoughts || item.notes || "");
  return truncateAtWord(`${intro}${detail ? ` ${detail}` : ""}`);
};

// Per-entry image, when the entry actually has one: an explicit image
// field, or the first image embedded in its notes. Null otherwise, so
// callers keep the site-wide social image instead of inventing one.
export const itemImage = (item) => {
  if (!item) return null;
  const explicit = typeof item.image === "string" ? item.image.trim() : "";
  const fromNotes =
    typeof item.notes === "string"
      ? item.notes.match(/!\[[^\]]*\]\(([^)\s]+)\)/)?.[1] || ""
      : "";
  const image = explicit || fromNotes;
  if (!image) return null;
  if (/^https?:\/\//.test(image)) return image;
  return `${SITE.url}${image.startsWith("/") ? "" : "/"}${image}`;
};

const itemDatePublished = (item) => {
  const value = item?.dateAdded;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const isRealDate =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
  return isRealDate ? value : null;
};

export const bookshelfItemPath = (item) =>
  `/recent-reads/${titleToSlug(item.title)}`;

const collectionSchema = {
  "@type": "CollectionPage",
  "@id": `${SITE.url}/recent-reads/#collection`,
  url: `${SITE.url}/recent-reads/`,
  name: "Recent Reads",
  description: SITE.bookshelfDescription,
  numberOfItems: bookshelfData.length,
  author: { "@id": `${SITE.url}/#person` },
  isPartOf: { "@id": `${SITE.url}/#website` },
};

export function buildBookshelfPageSchema(item) {
  if (!item) {
    return [
      websiteSchema,
      personSchema,
      collectionSchema,
      makeBreadcrumbSchema([
        { name: "Home", path: "/" },
        { name: "Recent Reads", path: "/recent-reads" },
      ]),
    ];
  }

  const pagePath = bookshelfItemPath(item);
  const sourceWork = {
    "@type": item.medium === "book" ? "Book" : "CreativeWork",
    name: item.title,
    ...(item.author
      ? { author: { "@type": "Person", name: item.author } }
      : {}),
    ...(item.url ? { url: item.url } : {}),
  };

  const datePublished = itemDatePublished(item);
  const image = itemImage(item);
  const keywords = (item.tags || []).join(", ");

  return [
    websiteSchema,
    personSchema,
    collectionSchema,
    {
      "@type": "Article",
      headline: `Reading notes on ${item.title}`,
      url: `${SITE.url}${pagePath}/`,
      description: itemDescription(item),
      author: { "@id": `${SITE.url}/#person` },
      about: sourceWork,
      ...(datePublished ? { datePublished } : {}),
      ...(image ? { image } : {}),
      ...(keywords ? { keywords } : {}),
      isPartOf: { "@id": `${SITE.url}/recent-reads/#collection` },
    },
    makeBreadcrumbSchema([
      { name: "Home", path: "/" },
      { name: "Recent Reads", path: "/recent-reads" },
      { name: item.title, path: pagePath },
    ]),
  ];
}
