import HomePage from "@/components/home/HomePage";
import { SITE } from "@/lib/siteMetadata";
import {
  buildMetadata,
  formatPageTitle,
  jsonLdGraph,
  personSchema,
  websiteSchema,
} from "@/lib/pageMetadata";

// CRA HomeDocumentTitle: title formatPageTitle() = "Ramya Iyer",
// description SITE.description = "Ramya Iyer.", pathname "/",
// schema [websiteSchema, personSchema].
export const metadata = buildMetadata({
  title: formatPageTitle(),
  description: SITE.description,
  pathname: "/",
});

export default function Page() {
  return (
    <>
      <script
        id="page-structured-data"
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLdGraph([websiteSchema, personSchema])),
        }}
      />
      <HomePage />
    </>
  );
}
