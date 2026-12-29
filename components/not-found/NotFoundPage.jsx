"use client";

import React from "react";
import Link from "next/link";
import { ADVICE_POOL } from "@/lib/advicePool";
import { createAdviceDealer } from "@/lib/adviceDealer";
import BackHomeLink from "@/components/BackHomeLink";
import "./NotFoundPage.css";
import "@/components/deep-dive/ArticleShell.css";

const dealer = createAdviceDealer(ADVICE_POOL);

// CRA /deep-dive/:slug with an unknown slug rendered its own in-place
// "not here (yet)" page (DeepDiveArticlePage, entry === null), not the
// generic 404. Static export can't generate that route (unknown slugs
// aren't known at build time), so GitHub Pages serves this 404 page at
// the /deep-dive/<slug>/ URL; detect that path client-side and swap in
// the CRA page. Single segment only: /deep-dive/a/b never matched the
// CRA route either and stays the generic 404. The 404 metadata already
// carries noindex/nofollow and no canonical, as CRA's deep-dive
// metadata did; only title/description differ, updated below.
const UNKNOWN_DEEP_DIVE = /^\/deep-dive\/[^/]+\/?$/;

function DeepDiveNotHere() {
  React.useEffect(() => {
    const previousTitle = document.title;
    document.title = "Deep Dive | Ramya Iyer";
    const description = document.querySelector('meta[name="description"]');
    const previousDescription = description?.getAttribute("content");
    description?.setAttribute(
      "content",
      "This deep dive does not exist (yet)."
    );
    return () => {
      document.title = previousTitle;
      if (description && previousDescription != null) {
        description.setAttribute("content", previousDescription);
      }
    };
  }, []);

  return (
    <main className="dd-article">
      <div className="dd-article__chrome">
        <Link href="/deep-dive/" className="dd-article__back">
          ← deep dives
        </Link>
        <BackHomeLink />
      </div>
      <h1 className="dd-article__title">not here (yet)</h1>
      <p className="dd-article__dek">
        this deep dive doesn&apos;t exist. maybe it&apos;s still being
        written.
      </p>
    </main>
  );
}

// Ported from CRA src/pages/not-found/NotFoundPage.jsx. Copy, class
// names, and the advice dealer are exact; theme colors come from
// [data-theme] CSS variables in NotFoundPage.css (exact CRA
// ThemeContext values) instead of useTheme, and the home link inlines
// BackHomeLink's markup (← + label) until that component lands.
export default function NotFoundPage() {
  const [advice, setAdvice] = React.useState(null);
  // Starts false so the prerendered 404.html (generic copy, noindex)
  // hydrates as-is; the effect swaps in the deep-dive page when the
  // URL that served this 404 is an unknown deep-dive slug. popstate
  // covers back/forward landing here without a remount.
  const [isUnknownDeepDive, setIsUnknownDeepDive] = React.useState(false);

  React.useEffect(() => {
    const check = () =>
      setIsUnknownDeepDive(UNKNOWN_DEEP_DIVE.test(window.location.pathname));
    check();
    window.addEventListener("popstate", check);
    return () => window.removeEventListener("popstate", check);
  }, []);

  if (isUnknownDeepDive) return <DeepDiveNotHere />;

  const dealAdvice = () => {
    setAdvice(dealer.next());
  };

  return (
    <div className="not-found-page">
      <main className="not-found-page__main" aria-labelledby="not-found-heading">
        <p className="not-found-page__code" aria-hidden="true">
          404
        </p>
        <h1 id="not-found-heading" className="not-found-page__headline">
          this page is daydreaming…
        </h1>
        <p className="not-found-page__message">
          it drifted off. let&apos;s get you back.
        </p>
        <Link href="/" className="back-home-link not-found-page__home">
          <span className="back-home-link__btn">← take me home</span>
        </Link>
        <nav className="not-found-page__links" aria-label="Other pages">
          <Link className="not-found-page__link" href="/recent-reads">
            recent reads
          </Link>
          <Link className="not-found-page__link" href="/ramya">
            about
          </Link>
        </nav>
        <button
          type="button"
          className="not-found-page__deal"
          onClick={dealAdvice}
        >
          deal me advice
        </button>
        {advice ? (
          <blockquote
            className="not-found-page__advice"
            cite={advice.source || undefined}
            aria-live="polite"
            aria-atomic="true"
          >
            <p className="not-found-page__quote">{advice.quote}</p>
            {advice.source ? (
              <footer className="not-found-page__source">{advice.source}</footer>
            ) : null}
          </blockquote>
        ) : null}
      </main>
    </div>
  );
}
