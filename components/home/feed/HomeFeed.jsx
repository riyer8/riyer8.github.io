"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useTheme } from "@/components/theme/ThemeContext";
import { SITE } from "@/lib/siteMetadata";
import StatusWidget from "../status/StatusWidget";
import FavoriteStars from "@/components/bookshelf/FavoriteStars";
import { getRecentReads } from "./homeFeedData";
import useSubstackPosts from "./useSubstackPosts";
import useGithubRepos from "./useGithubRepos";
import "./HomeFeed.css";

const ExternalArrow = () => (
  <span className="home-feed-card__arrow" aria-hidden="true">
    ↗
  </span>
);

const InternalArrow = () => (
  <span className="home-feed-card__arrow" aria-hidden="true">
    →
  </span>
);

const SectionHead = ({ id, title, href, to, linkLabel }) => {
  const hasArrow = linkLabel.endsWith(" →");
  const linkText = hasArrow ? linkLabel.slice(0, -2) : linkLabel;
  const linkContent = (
    <>
      <span>{linkText}</span>
      {hasArrow ? (
        <span className="home-feed__section-link-arrow" aria-hidden="true">
          →
        </span>
      ) : null}
    </>
  );

  return (
    <div className="home-feed__section-head">
      <h2 id={id} className="home-feed__section-title">
        {title}
      </h2>
      {to ? (
        <Link href={to} className="home-feed__section-link" aria-label={linkLabel}>
          {linkContent}
        </Link>
      ) : href ? (
        <a
          href={href}
          className="home-feed__section-link"
          target="_blank"
          rel="noopener noreferrer"
          aria-label={linkLabel}
        >
          {linkContent}
        </a>
      ) : null}
    </div>
  );
};

const BuildCard = ({ build }) => (
  <a
    className="home-feed-card home-feed-card--build"
    href={build.url || build.href}
    target="_blank"
    rel="noopener noreferrer"
  >
    <h3 className="home-feed-card__title">{build.name}</h3>
    {build.why ? (
      <p className="home-feed-card__why">{build.why}</p>
    ) : null}
    <small className="home-feed-card__github">github ↗</small>
  </a>
);

// Selected builds as a horizontal shelf rail: a scroll-snap flex row.
// Scrollability is signalled by edge arrows, a fade at the edge, and a
// partially visible next card (the peek). The fade is scroll-aware: the
// right edge fades only while there is more to the right, and the left
// edge fades only once scrolled right of the start. The rail itself is
// keyboard-focusable so it can be scrolled with arrow keys.
const BuildsRail = ({ builds }) => {
  const railRef = useRef(null);
  const [scrollable, setScrollable] = useState(false);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);
  const [arrowsEntered, setArrowsEntered] = useState(false);

  // Arrow entrance runs once on mount: fade in after the rest of
  // the page cascade. Scroll/state changes never replay it.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setArrowsEntered(true);
      return undefined;
    }
    const timer = window.setTimeout(() => setArrowsEntered(true), 900);
    return () => window.clearTimeout(timer);
  }, []);

  const updateRailState = useCallback(() => {
    const rail = railRef.current;
    if (!rail) return;
    // Snap settling and fractional scroll positions can leave the rail a
    // few pixels shy of the mathematical edge. Treat that as the edge so
    // the fade and arrow on that side both switch off together.
    const EDGE_TOLERANCE_PX = 8;
    const maxScroll = Math.max(0, rail.scrollWidth - rail.clientWidth);
    setScrollable(maxScroll > EDGE_TOLERANCE_PX);
    setAtStart(rail.scrollLeft <= EDGE_TOLERANCE_PX);
    setAtEnd(
      maxScroll <= EDGE_TOLERANCE_PX ||
        rail.scrollLeft >= maxScroll - EDGE_TOLERANCE_PX
    );
  }, []);

  useEffect(() => {
    updateRailState();
  }, [builds, updateRailState]);

  useEffect(() => {
    window.addEventListener("resize", updateRailState);
    return () => window.removeEventListener("resize", updateRailState);
  }, [updateRailState]);

  const scrollRail = (direction) => {
    const rail = railRef.current;
    if (!rail) return;
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    rail.scrollBy({
      // One card (232px) + rail gap (14px).
      left: direction * 246,
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  };

  const railClassName = [
    "home-feed__rail",
    scrollable && !atEnd ? "home-feed__rail--fade-right" : null,
    scrollable && !atStart ? "home-feed__rail--fade-left" : null,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className={`home-feed__rail-wrap${arrowsEntered ? " arrows-entered" : ""}`}
    >
      <div
        className={railClassName}
        ref={railRef}
        onScroll={updateRailState}
        tabIndex={0}
        role="region"
        aria-label="Selected builds"
      >
        {builds.map((build) => (
          <BuildCard key={build.name} build={build} />
        ))}
      </div>
      {/* Always mounted (disabled at the start, like the right arrow
          at the end) so the entrance fade runs once on mount and
          never replays when scrolling reveals it. */}
      <button
        className="home-feed__rail-arrow home-feed__rail-arrow--left"
        type="button"
        aria-label="Scroll builds left"
        disabled={!scrollable || atStart}
        onClick={() => scrollRail(-1)}
      >
        ←
      </button>
      <button
        className="home-feed__rail-arrow home-feed__rail-arrow--right"
        type="button"
        aria-label="Scroll builds right"
        disabled={!scrollable || atEnd}
        onClick={() => scrollRail(1)}
      >
        →
      </button>
    </div>
  );
};

const PostCard = ({ post }) => {
  // A dead Substack image swaps to the same empty aspect-ratio box
  // instead of a broken-image icon or a layout jump.
  const [imageFailed, setImageFailed] = useState(false);
  return (
  <a
    className="home-feed-card home-feed-card--media"
    href={post.url}
    target="_blank"
    rel="noopener noreferrer"
  >
    {post.image && !imageFailed ? (
      <img
        className="home-feed-card__image"
        src={post.image}
        alt=""
        loading="lazy"
        decoding="async"
        onError={() => setImageFailed(true)}
      />
    ) : (
      <div className="home-feed-card__image home-feed-card__image--empty" />
    )}
    <div className="home-feed-card__copy">
      <h3 className="home-feed-card__title">
        {post.title}
        <ExternalArrow />
      </h3>
      {post.description ? (
        <p className="home-feed-card__body">{post.description}</p>
      ) : null}
      {post.dateLabel ? (
        <p className="home-feed-card__meta">{post.dateLabel}</p>
      ) : null}
    </div>
  </a>
  );
};

const BookCard = ({ book, starColor }) => (
  <Link className="home-feed-card home-feed-card--book" href={book.to}>
    <div className="home-feed-card__heading">
      <h3 className="home-feed-card__title">
        {book.title}
        <InternalArrow />
      </h3>
      <FavoriteStars
        item={book}
        size={12}
        color={starColor}
        className="home-feed-card__stars"
      />
    </div>
    {book.thinking ? (
      <p className="home-feed-card__thinking">{book.thinking}</p>
    ) : null}
    <p className="home-feed-card__meta">
      {[book.author, book.dateLabel].filter(Boolean).join(" · ")}
    </p>
  </Link>
);

const HomeFeed = () => {
  // CRA useTheme() returns { theme, toggleTheme }; tolerate a flat
  // { isDarkMode, colors, toggleTheme } shape too.
  const themeContext = useTheme();
  const theme = themeContext.theme ?? themeContext;
  // Limit, 2-column Writing grid and the 2 fallback posts all
  // agree on two.
  const posts = useSubstackPosts({ limit: 2 });
  const builds = useGithubRepos();
  const starColor = theme.isDarkMode ? "#FFD700" : "#000";

  // Recent reads: show as many as fit nicely in one row — 3 when there
  // is room, 2 when 3 would be cramped, 1 on a narrow phone. The grid
  // stays a single row (no wrapping); the count trims instead.
  // 1200 (3 reads) first render matches CRA prerender + hydration;
  // the effect corrects to the real width on mount.
  const [viewportWidth, setViewportWidth] = useState(1200);
  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  const readColumns =
    viewportWidth >= 1100 ? 3 : viewportWidth >= 600 ? 2 : 1;
  const recentReads = getRecentReads(undefined, { limit: readColumns });

  return (
    <div
      className="home-feed"
      style={{
        "--home-text": theme.colors.text,
        "--home-muted": theme.colors.textSecondary,
        "--home-accent": theme.colors.accent,
        "--home-accent-text": theme.colors.accentText,
        "--home-border": theme.colors.border,
        "--home-card": theme.colors.cardBackground,
      }}
    >
      <section className="home-feed__intro" aria-label="Currently">
        <StatusWidget />
      </section>

      <section className="home-feed__section" aria-labelledby="home-builds">
        <SectionHead
          id="home-builds"
          title="Selected builds"
          href={SITE.profiles.github}
          linkLabel="all on github →"
        />
        <BuildsRail builds={builds} />
      </section>

      <section className="home-feed__section" aria-labelledby="home-writing">
        <SectionHead
          id="home-writing"
          title="Writing"
          href={SITE.profiles.substack}
          linkLabel="substack →"
        />
        <div className="home-feed__row home-feed__row--writing">
          {posts.map((post) => (
            <PostCard key={post.url} post={post} />
          ))}
        </div>
      </section>

      <section className="home-feed__section" aria-labelledby="home-reads">
        <SectionHead
          id="home-reads"
          title="Recent reads"
          to="/recent-reads"
          linkLabel="all reads →"
        />
        <div
          className="home-feed__row"
          style={{ gridTemplateColumns: `repeat(${readColumns}, minmax(0, 1fr))` }}
        >
          {recentReads.map((book) => (
            <BookCard key={book.title} book={book} starColor={starColor} />
          ))}
        </div>
      </section>
    </div>
  );
};

export default HomeFeed;
