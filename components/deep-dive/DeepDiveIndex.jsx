import Link from "next/link";
import BackHomeLink from "@/components/BackHomeLink";
import "./DeepDiveIndex.css";

/**
 * Deep Dives index (/deep-dive) — direct-link only: absent from nav,
 * homepage, command palette, changelog, llms.txt, and the sitemap;
 * metadata (app/deep-dive/page.jsx) is noindex with no canonical.
 * Port of CRA src/pages/deep-dive/DeepDivePage.jsx; entries come from
 * lib/deep-dive.js listDeepDives() (newest first).
 */
export default function DeepDiveIndex({ entries }) {
  return (
    <main className="deep-dive">
      <div className="deep-dive__chrome">
        <BackHomeLink />
      </div>

      <header className="deep-dive__header">
        <h1 className="deep-dive__title">Deep Dives</h1>
        <p className="deep-dive__subline">longer pieces i&apos;ve gone deep on.</p>
      </header>

      <div className="deep-dive__grid">
        {entries.map((entry) => (
          <Link
            key={entry.slug}
            href={`/deep-dive/${entry.slug}/`}
            className="deep-dive-card deep-dive-card--link"
          >
            <div className="deep-dive-card__media">
              {/* eslint-disable-next-line @next/next/no-img-element -- static export, CRA parity */}
              <img
                src={entry.image}
                alt={entry.imageAlt || ""}
                loading="lazy"
                decoding="async"
              />
            </div>
            <div className="deep-dive-card__copy">
              <h2 className="deep-dive-card__title">{entry.title}</h2>
              <p className="deep-dive-card__date">
                <time dateTime={entry.dateIso || undefined}>{entry.date}</time>
              </p>
              <p className="deep-dive-card__description">{entry.description}</p>
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}
