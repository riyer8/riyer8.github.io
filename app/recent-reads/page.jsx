import BookshelfPage from "@/components/bookshelf/BookshelfPage";
import { buildBookshelfPageSchema } from "@/lib/bookshelf/bookshelfSchema";

// Exact CRA metadata (BookshelfPage usePageMetadata + siteMetadata):
// title formatPageTitle("Recent Reads"), SITE.bookshelfDescription,
// pathname /recent-reads, type website, default 500x500 social image.
const TITLE = "Recent Reads | Ramya Iyer";
const DESCRIPTION =
  "Ramya Iyer's recent reads: essays, books, and reading notes she keeps coming back to.";
const CANONICAL = "https://riyer8.github.io/recent-reads/";
const IMAGE = "https://riyer8.github.io/assets/pageIcon.png";

export const metadata = {
  title: TITLE,
  description: DESCRIPTION,
  robots: { index: true, follow: true },
  alternates: { canonical: CANONICAL },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    type: "website",
    url: CANONICAL,
    siteName: "ramya iyer",
    locale: "en_US",
    images: [{ url: IMAGE, width: 500, height: 500, alt: "Ramya Iyer" }],
  },
  twitter: {
    card: "summary",
    title: TITLE,
    description: DESCRIPTION,
    images: [{ url: IMAGE, alt: "Ramya Iyer" }],
    creator: "@ramya_iyer1",
    site: "@ramya_iyer1",
  },
};

export default function RecentReadsPage() {
  // WebSite + Person + CollectionPage (numberOfItems 59) + breadcrumb,
  // exactly the CRA @graph for the list route.
  const schema = {
    "@context": "https://schema.org",
    "@graph": buildBookshelfPageSchema(null),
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
      <BookshelfPage />
    </>
  );
}
