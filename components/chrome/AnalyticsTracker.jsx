"use client";

// Port of CRA src/components/AnalyticsTracker.jsx. The gtag.js loader
// and `gtag('config', 'G-DZFKV1JFFE', { send_page_view: false })` live
// in the root layout <head> (verbatim from CRA public/index.html);
// this component sends the page_view on every route change, as CRA
// did from src/index.js.
import { Suspense, useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";

function AnalyticsTrackerInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.toString();

  useEffect(() => {
    if (typeof window.gtag === "function") {
      // CRA page_path was location.pathname + location.search with no
      // trailing slash ("/ramya"). Next is configured with
      // trailingSlash: true, so strip it (except root) to keep GA
      // page paths continuous with the CRA site.
      const pagePath =
        pathname && pathname !== "/"
          ? pathname.replace(/\/+$/, "")
          : pathname || "/";
      window.gtag("event", "page_view", {
        page_path: pagePath + (search ? `?${search}` : ""),
        page_title: document.title,
      });
    }
  }, [pathname, search]);

  return null;
}

// useSearchParams needs a Suspense boundary in a static export.
export default function AnalyticsTracker() {
  return (
    <Suspense fallback={null}>
      <AnalyticsTrackerInner />
    </Suspense>
  );
}
