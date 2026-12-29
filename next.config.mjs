import createMDX from "@next/mdx";

/** Static export so the site keeps deploying to GitHub Pages
 *  (riyer8.github.io) with the same gh-pages flow as the CRA build. */
const nextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  pageExtensions: ["js", "jsx", "mdx"],
};

const withMDX = createMDX({
  options: {
    // String plugin names: Turbopack requires serializable loader options.
    remarkPlugins: [
      `${process.cwd()}/lib/remark-escape-raw-html.mjs`,
      "remark-gfm",
      `${process.cwd()}/lib/remark-highlight.mjs`,
    ],
  },
});

export default withMDX(nextConfig);
