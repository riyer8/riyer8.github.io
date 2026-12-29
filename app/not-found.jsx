import NotFoundPage from "@/components/not-found/NotFoundPage";
import {
  buildMetadata,
  formatPageTitle,
  jsonLdGraph,
} from "@/lib/pageMetadata";

// CRA NotFoundPage usePageMetadata: title formatPageTitle("page not
// found"), description below, pathname = actual location, robots
// noindex/nofollow, includeCanonical false, empty JSON-LD graph.
// Next serves this as the static 404 (out/404.html) for unknown
// routes; there is no per-request pathname, so canonical/og:url are
// omitted exactly as CRA removed them.
export const metadata = buildMetadata({
  title: formatPageTitle("page not found"),
  description:
    "This page could not be found on Ramya Iyer's site. Return home or browse her recent reading notes.",
  robots: "noindex, nofollow",
  canonical: false,
});

export default function NotFound() {
  return (
    <>
      <script
        id="page-structured-data"
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLdGraph([])),
        }}
      />
      <NotFoundPage />
    </>
  );
}
