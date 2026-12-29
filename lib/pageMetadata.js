import { absoluteAssetUrl, canonicalUrl, SITE } from "./siteMetadata.js";

const SITE_TITLE = SITE.name;

/** Build a tab title: segments joined with " | ", ending with the site name. */
export function formatPageTitle(...segments) {
  const parts = segments.filter(Boolean).map((segment) => {
    const value = String(segment);
    return `${value.charAt(0).toUpperCase()}${value.slice(1)}`;
  });
  if (parts.length === 0) return SITE_TITLE;
  return [...parts, SITE_TITLE].join(" | ");
}

export const personSchema = {
  "@type": "Person",
  "@id": `${SITE.url}/#person`,
  name: SITE.name,
  alternateName: SITE.shortName,
  url: `${SITE.url}/`,
  description: SITE.description,
};

export const websiteSchema = {
  "@type": "WebSite",
  "@id": `${SITE.url}/#website`,
  url: `${SITE.url}/`,
  name: SITE.shortName,
  description: SITE.description,
  author: { "@id": `${SITE.url}/#person` },
  inLanguage: SITE.language,
};

export const makeBreadcrumbSchema = (items) => ({
  "@type": "BreadcrumbList",
  itemListElement: items.map((item, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name: item.name,
    ...(item.path ? { item: canonicalUrl(item.path) } : {}),
  })),
});

/** Alias matching the CRA helper's role as the breadcrumb JSON-LD builder. */
export const breadcrumbSchema = makeBreadcrumbSchema;

/**
 * The CRA usePageMetadata wrote one #page-structured-data script:
 * { "@context": "https://schema.org", "@graph": schema.filter(Boolean) }.
 * Render the return value in a
 * <script id="page-structured-data" type="application/ld+json"> tag.
 */
export const jsonLdGraph = (schema = []) => ({
  "@context": "https://schema.org",
  "@graph": (Array.isArray(schema) ? schema : [schema]).filter(Boolean),
});

const parseRobots = (robots) => {
  if (robots && typeof robots === "object") return robots;
  const value = String(robots || "index, follow").toLowerCase();
  return {
    index: !value.includes("noindex"),
    follow: !value.includes("nofollow"),
  };
};

/**
 * Next.js Metadata equivalent of the CRA usePageMetadata defaults
 * (src/seo/pageMetadata.js): title, description, robots, canonical,
 * og:title/description/type/url/image(+500x500/alt for the default
 * image only)/site_name/locale, twitter summary/title/description/
 * image(+alt for the default image only)/creator/site.
 *
 * canonical: undefined/true -> canonicalUrl(pathname) (trailing slash,
 * root excepted); a string -> that path/URL canonicalized; false ->
 * no canonical and no og:url (CRA includeCanonical: false, used by
 * the 404 and deep-dive routes). `includeCanonical: false` is also
 * accepted as an alias. Nulls below unset values inherited from the
 * root layout metadata; verify they render as absent tags in the
 * static export for no-canonical routes.
 */
export function buildMetadata({
  title,
  description,
  pathname = "/",
  type = "website",
  image = SITE.socialImage,
  robots = "index, follow",
  canonical,
  includeCanonical = true,
} = {}) {
  const include = includeCanonical !== false && canonical !== false;
  const canonicalHref = !include
    ? null
    : typeof canonical === "string"
      ? canonical.startsWith("http")
        ? canonical
        : canonicalUrl(canonical)
      : canonicalUrl(pathname);
  const imageUrl = absoluteAssetUrl(image);
  // Dimensions/alt are known only for the default social image
  // (pageIcon.png, 500×500); a custom image must not inherit them.
  const isDefaultImage = image === SITE.socialImage;

  return {
    metadataBase: new URL(SITE.url),
    title,
    description,
    robots: parseRobots(robots),
    alternates: { canonical: canonicalHref },
    openGraph: {
      title,
      description,
      type,
      url: canonicalHref,
      siteName: SITE.shortName,
      locale: SITE.locale,
      images: [
        isDefaultImage
          ? { url: imageUrl, width: 500, height: 500, alt: SITE.name }
          : { url: imageUrl },
      ],
    },
    twitter: {
      card: "summary",
      title,
      description,
      images: [
        isDefaultImage ? { url: imageUrl, alt: SITE.name } : imageUrl,
      ],
      creator: SITE.twitterHandle,
      site: SITE.twitterHandle,
    },
  };
}
