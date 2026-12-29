"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import BackHomeLink from "@/components/BackHomeLink";
import "./ArticleShell.css";

const REVEAL_SELECTOR = [
  ".dd-animate",
  ".dd-callout",
  ".dd-aside",
  ".dd-figure",
  ".dd-table-wrap",
  ".dd-code",
  ".dd-quote",
  ".dd-article__body > h2",
  ".dd-article__body > blockquote",
].join(",");

/**
 * One Deep Dive article (/deep-dive/<slug>): chrome pills, header,
 * MDX body (children), footer pill — port of CRA DeepDiveArticlePage.
 * Reading progress, scroll-reveal, and image zoom behave as in CRA;
 * footnote preview tooltips are enhanced client-side because
 * remark-gfm generates the notes section (CRA's renderer baked
 * data-preview into each ref).
 */
export default function ArticleShell({ entry, children }) {
  const bodyRef = useRef(null);
  const [progress, setProgress] = useState(0);
  const [zoomed, setZoomed] = useState(null);

  // Reading progress: thin bar pinned to the very top, under the
  // theme toggle's layer so they never fight.
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const max =
        document.documentElement.scrollHeight - window.innerHeight;
      setProgress(max > 0 ? Math.min(1, window.scrollY / max) : 0);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  // Scroll-reveal, once per element. Only elements below the fold get
  // hidden, so the prerendered / reduced-motion / no-JS page is never
  // blank.
  useEffect(() => {
    const root = bodyRef.current;
    if (!root) return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return undefined;
    }
    const targets = [...root.querySelectorAll(REVEAL_SELECTOR)].filter(
      (el) => el.getBoundingClientRect().top > window.innerHeight * 0.92
    );
    if (!targets.length || typeof IntersectionObserver === "undefined") {
      return undefined;
    }
    targets.forEach((el) => el.classList.add("dd-reveal"));
    const observer = new IntersectionObserver(
      (records) => {
        records.forEach((record) => {
          if (record.isIntersecting) {
            record.target.classList.add("dd-reveal--visible");
            observer.unobserve(record.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.05 }
    );
    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  // Footnote previews: copy each note's text (minus its backlink) onto
  // the ref as data-preview for the CSS tooltip, and give the ref the
  // CRA aria-label. Without JS the refs still jump to the notes.
  useEffect(() => {
    const root = bodyRef.current;
    if (!root) return;
    root.querySelectorAll("a[data-footnote-ref]").forEach((ref) => {
      const id = (ref.getAttribute("href") || "").replace(/^#/, "");
      const note = id ? document.getElementById(id) : null;
      if (note) {
        const clone = note.cloneNode(true);
        clone
          .querySelectorAll("a[data-footnote-backref]")
          .forEach((backlink) => backlink.remove());
        const preview = clone.textContent.replace(/\s+/g, " ").trim();
        if (preview) ref.setAttribute("data-preview", preview);
      }
      const number = ref.textContent.trim();
      if (number) ref.setAttribute("aria-label", `Footnote ${number}`);
    });
  }, []);

  // Click a figure image to zoom; Esc or click anywhere closes.
  useEffect(() => {
    if (!zoomed) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") setZoomed(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [zoomed]);

  const handleBodyClick = (event) => {
    const img = event.target.closest(".dd-figure img, .dd-article__body > p > img");
    if (img) setZoomed({ src: img.src, alt: img.alt || "" });
  };

  return (
    <main className="dd-article">
      <div
        className="dd-progress"
        style={{ transform: `scaleX(${progress})` }}
        aria-hidden="true"
      />
      <div className="dd-article__chrome">
        <Link href="/deep-dive/" className="dd-article__back">
          ← deep dives
        </Link>
        <BackHomeLink />
      </div>

      <header className="dd-article__header">
        <h1 className="dd-article__title">{entry.title}</h1>
        {entry.description ? (
          <p className="dd-article__dek">{entry.description}</p>
        ) : null}
        {entry.date ? (
          <p className="dd-article__date">
            <time dateTime={entry.dateIso || undefined}>{entry.date}</time>
          </p>
        ) : null}
      </header>

      <div ref={bodyRef} className="dd-article__body" onClick={handleBodyClick}>
        {children}
      </div>

      <footer className="dd-article__footer">
        <Link href="/deep-dive/" className="dd-article__back">
          ← all deep dives
        </Link>
      </footer>

      {zoomed ? (
        <button
          type="button"
          className="dd-zoom"
          onClick={() => setZoomed(null)}
          aria-label="Close enlarged image"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- zoom of authored image */}
          <img src={zoomed.src} alt={zoomed.alt} />
        </button>
      ) : null}
    </main>
  );
}
