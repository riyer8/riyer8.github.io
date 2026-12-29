import bookshelfData from "@/lib/bookshelf/data/bookshelfData.js";
import { titleToSlug } from "@/lib/bookshelf/bookshelfUtils.js";
import { SITE } from "@/lib/siteMetadata";

// Static export (next.config output: "export"): generate sitemap.xml
// at build time, like the CRA prerenderer's writeSitemap.
export const dynamic = "force-static";

const normalizeRoute = (route) =>
  route === "/" ? "/" : `/${route.replace(/^\/+|\/+$/g, "")}/`;

const toIsoDate = (value) => {
  if (!value || typeof value !== "string") return null;
  const match = value.trim().match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : null;
};

const maxIsoDate = (dates) => dates.filter(Boolean).sort().at(-1) || null;

/**
 * 62 indexable URLs, exactly as CRA scripts/prerender.cjs buildRoutes:
 * / weekly 1.0, /ramya/ monthly 0.8, /recent-reads/ weekly 0.9 with
 * lastmod = max dateAdded, then all 59 reads (20 visible + 39
 * archived, still indexable) monthly 0.6 with lastmod = dateAdded
 * when valid. No lastmod is invented for / or /ramya/. Deep-dive
 * (direct-link only, noindex) and the 404 are never listed.
 * Duplicate or empty slugs throw, as in the prerenderer.
 */
export default function sitemap() {
  const detailEntries = bookshelfData.map((item) => {
    if (!item.title?.trim()) throw new Error("A bookshelf item is missing a title.");
    const slug = titleToSlug(item.title);
    if (!slug) throw new Error(`Could not create a slug for "${item.title}".`);
    return {
      route: normalizeRoute(`/recent-reads/${slug}`),
      lastmod: toIsoDate(item.dateAdded),
      changefreq: "monthly",
      priority: 0.6,
    };
  });

  const recentReadsLastmod = maxIsoDate(detailEntries.map((entry) => entry.lastmod));
  const routes = [
    { route: "/", lastmod: null, changefreq: "weekly", priority: 1.0 },
    { route: "/ramya/", lastmod: null, changefreq: "monthly", priority: 0.8 },
    {
      route: "/recent-reads/",
      lastmod: recentReadsLastmod,
      changefreq: "weekly",
      priority: 0.9,
    },
    ...detailEntries,
  ];

  const duplicates = routes
    .map((entry) => entry.route)
    .filter((route, index, all) => all.indexOf(route) !== index);
  if (duplicates.length) {
    throw new Error(
      `Duplicate prerender routes: ${[...new Set(duplicates)].join(", ")}`
    );
  }

  return routes.map((entry) => ({
    url: `${SITE.url}${entry.route}`,
    ...(entry.lastmod ? { lastModified: entry.lastmod } : {}),
    changeFrequency: entry.changefreq,
    priority: entry.priority,
  }));
}
