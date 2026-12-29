import { notFound } from "next/navigation";
import ArticleShell from "@/components/deep-dive/ArticleShell";
import { getDeepDiveBySlug, listDeepDives } from "@/lib/deep-dive";
import {
  buildMetadata,
  formatPageTitle,
  jsonLdGraph,
} from "@/lib/pageMetadata";

/**
 * One Deep Dive article (/deep-dive/<slug>/), rendered from
 * content/deep-dive/<slug>.mdx. Direct-link only like the index.
 * CRA DeepDiveArticlePage usePageMetadata: title
 * formatPageTitle(entry.title), description from frontmatter, image
 * only if present, robots noindex/nofollow, includeCanonical false
 * (no canonical, no og:url), schema [] (empty JSON-LD graph below).
 *
 * Only real articles are generated. Unknown slugs hit the app
 * not-found (static export serves out/404.html at that URL), which
 * detects the /deep-dive/<slug>/ path client-side and renders CRA's
 * in-place "not here (yet)" page instead of the generic 404 — see
 * components/not-found/NotFoundPage.jsx.
 * dynamicParams stays false: true would break the static export.
 */
export const dynamicParams = false;

export function generateStaticParams() {
  return listDeepDives().map((entry) => ({ slug: entry.slug }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const entry = getDeepDiveBySlug(slug);
  if (!entry) {
    return buildMetadata({
      title: formatPageTitle("Deep Dive"),
      description: "This deep dive does not exist (yet).",
      pathname: `/deep-dive/${slug}`,
      robots: "noindex, nofollow",
      canonical: false,
    });
  }
  return buildMetadata({
    title: formatPageTitle(entry.title),
    description: entry.description,
    pathname: `/deep-dive/${slug}`,
    robots: "noindex, nofollow",
    canonical: false,
    ...(entry.image ? { image: entry.image } : {}),
  });
}

export default async function DeepDiveArticlePage({ params }) {
  const { slug } = await params;
  const entry = getDeepDiveBySlug(slug);
  if (!entry) notFound();

  const { default: Content } = await import(
    `@/content/deep-dive/${slug}.mdx`
  );

  return (
    <>
      <script
        id="page-structured-data"
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLdGraph([])),
        }}
      />
      <ArticleShell entry={entry}>
        <Content />
      </ArticleShell>
    </>
  );
}
