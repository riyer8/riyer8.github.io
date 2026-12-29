import DeepDiveIndex from "@/components/deep-dive/DeepDiveIndex";
import { listDeepDives } from "@/lib/deep-dive";
import {
  buildMetadata,
  formatPageTitle,
  jsonLdGraph,
} from "@/lib/pageMetadata";

/**
 * Deep Dives index (/deep-dive/) — direct-link only: no nav, palette,
 * sitemap, or llms entry. CRA DeepDivePage usePageMetadata: title
 * formatPageTitle("Deep Dives"), robots noindex/nofollow,
 * includeCanonical false (no canonical, no og:url), schema [] (empty
 * JSON-LD graph below). Static export still writes
 * out/deep-dive/index.html so a direct load works on GitHub Pages.
 */
export const metadata = buildMetadata({
  title: formatPageTitle("Deep Dives"),
  description: "Longer pieces Ramya Iyer has gone deep on.",
  pathname: "/deep-dive",
  robots: "noindex, nofollow",
  canonical: false,
});

export default function DeepDivePage() {
  return (
    <>
      <script
        id="page-structured-data"
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLdGraph([])),
        }}
      />
      <DeepDiveIndex entries={listDeepDives()} />
    </>
  );
}
