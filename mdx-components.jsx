import { mdxComponents } from "@/components/deep-dive/mdx-components";

/**
 * Next MDX convention file: @next/mdx picks up useMDXComponents from
 * the project root. The mapping is the Deep Dive one (headings with
 * anchors, external-link ↗, figures, Callout/Aside/Quote/Sources/
 * Figure/Animate) — deep dives are the site's only MDX, so articles
 * use those components with no imports.
 */
export function useMDXComponents(components) {
  return {
    ...mdxComponents,
    ...components,
  };
}
