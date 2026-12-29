import { notFound } from "next/navigation";
import BookshelfPage from "@/components/bookshelf/BookshelfPage";
import bookshelfData from "@/lib/bookshelf/data/bookshelfData";
import { titleToSlug } from "@/lib/bookshelf/bookshelfUtils";
import {
  buildBookshelfPageSchema,
  itemDescription,
  itemImage,
} from "@/lib/bookshelf/bookshelfSchema";

// All 59 entries (20 visible + 39 archived) get a prerendered route,
// exactly like the CRA prerender; unknown slugs fall through to the
// Next not-found page (CRA rendered NotFoundPage for them).
export const dynamicParams = false;

export function generateStaticParams() {
  return bookshelfData.map((item) => ({ slug: titleToSlug(item.title) }));
}

const findItem = (slug) => {
  if (!slug) return null;
  let decoded = slug;
  try {
    decoded = decodeURIComponent(slug);
  } catch {
    decoded = slug;
  }
  return (
    bookshelfData.find((item) => titleToSlug(item.title) === decoded) || null
  );
};

// CRA formatPageTitle: capitalize first char of each segment, join
// with " | ", append the site name.
const formatPageTitle = (...segments) => {
  const parts = segments.filter(Boolean).map((segment) => {
    const value = String(segment);
    return `${value.charAt(0).toUpperCase()}${value.slice(1)}`;
  });
  return [...parts, "Ramya Iyer"].join(" | ");
};

const DEFAULT_IMAGE = "https://riyer8.github.io/assets/pageIcon.png";

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const item = findItem(slug);
  if (!item) return {};

  const title = formatPageTitle(item.title, "Recent Reads");
  const description = itemDescription(item);
  const canonical = `https://riyer8.github.io/recent-reads/${titleToSlug(item.title)}/`;
  // Per-entry image when the entry has one; otherwise the site-wide
  // social image. Dimensions/alt only for the default image (CRA
  // usePageMetadata removed them for custom images).
  const customImage = itemImage(item);
  const image = customImage || DEFAULT_IMAGE;

  return {
    title,
    description,
    robots: { index: true, follow: true },
    alternates: { canonical },
    openGraph: {
      title,
      description,
      type: "article",
      url: canonical,
      siteName: "ramya iyer",
      locale: "en_US",
      images: [
        customImage
          ? { url: image }
          : { url: image, width: 500, height: 500, alt: "Ramya Iyer" },
      ],
    },
    twitter: {
      card: "summary",
      title,
      description,
      // Alt only for the default image, matching og:image above and
      // the CRA usePageMetadata removal for custom images.
      images: [customImage ? image : { url: image, alt: "Ramya Iyer" }],
      creator: "@ramya_iyer1",
      site: "@ramya_iyer1",
    },
  };
}

export default async function RecentReadPage({ params }) {
  const { slug } = await params;
  const item = findItem(slug);
  if (!item) notFound();

  // WebSite + Person + CollectionPage + Article + 3-level breadcrumb,
  // exactly the CRA @graph with the drawer open on this entry.
  const schema = {
    "@context": "https://schema.org",
    "@graph": buildBookshelfPageSchema(item),
  };
  return (
    <>
      <script
        id="page-structured-data"
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(schema).replace(/</g, "\\u003c"),
        }}
      />
      <BookshelfPage slug={slug} />
    </>
  );
}
