import AboutPage from "@/components/about/AboutPage";

// Ported from CRA AboutPage's usePageMetadata call + pageMetadata.js
// schemas (websiteSchema, personSchema, ProfilePage, breadcrumb).
// Values are exact: title formatPageTitle("about"), description
// SITE.aboutDescription, pathname /ramya, type profile, canonical
// with trailing slash, default 500x500 social image.
export const metadata = {
  title: "About | Ramya Iyer",
  description: "Meet Ramya Iyer.",
  robots: { index: true, follow: true },
  alternates: { canonical: "https://riyer8.github.io/ramya/" },
  openGraph: {
    title: "About | Ramya Iyer",
    description: "Meet Ramya Iyer.",
    type: "profile",
    url: "https://riyer8.github.io/ramya/",
    siteName: "ramya iyer",
    locale: "en_US",
    images: [
      {
        url: "https://riyer8.github.io/assets/pageIcon.png",
        width: 500,
        height: 500,
        alt: "Ramya Iyer",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "About | Ramya Iyer",
    description: "Meet Ramya Iyer.",
    images: [{ url: "https://riyer8.github.io/assets/pageIcon.png", alt: "Ramya Iyer" }],
    creator: "@ramya_iyer1",
    site: "@ramya_iyer1",
  },
};

const ABOUT_SCHEMA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": "https://riyer8.github.io/#website",
      url: "https://riyer8.github.io/",
      name: "ramya iyer",
      description: "Ramya Iyer.",
      author: { "@id": "https://riyer8.github.io/#person" },
      inLanguage: "en",
    },
    {
      "@type": "Person",
      "@id": "https://riyer8.github.io/#person",
      name: "Ramya Iyer",
      alternateName: "ramya iyer",
      url: "https://riyer8.github.io/",
      description: "Ramya Iyer.",
    },
    {
      "@type": "ProfilePage",
      "@id": "https://riyer8.github.io/ramya/#profile",
      url: "https://riyer8.github.io/ramya/",
      name: "About Ramya Iyer",
      mainEntity: { "@id": "https://riyer8.github.io/#person" },
      isPartOf: { "@id": "https://riyer8.github.io/#website" },
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "Home",
          item: "https://riyer8.github.io/",
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "About Ramya Iyer",
          item: "https://riyer8.github.io/ramya/",
        },
      ],
    },
  ],
};

export default function RamyaPage() {
  return (
    <>
      <script
        id="page-structured-data"
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(ABOUT_SCHEMA) }}
      />
      <AboutPage />
    </>
  );
}
