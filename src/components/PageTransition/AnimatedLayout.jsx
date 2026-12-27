import React, { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigationType, useOutlet } from "react-router";
import { motion, useReducedMotion } from "framer-motion";
import { useTheme } from "../ThemeContext/ThemeContext";
import "./AnimatedLayout.css";

/** Top-level pages only — bookshelf list/detail share one transition. */
function getTransitionKey(pathname) {
  if (pathname.startsWith("/recent-reads")) return "/recent-reads";
  return pathname;
}

const COVER = { duration: 0.24, ease: [0.4, 0, 0.2, 1] };
const REVEAL = { duration: 0.4, ease: [0.22, 1, 0.36, 1] };
// Cascade stagger is capped so the last item is not still dropping
// seconds after navigation (see armCascade).
const CASCADE_INDEX_CAP = 20;
const CASCADE_CLEANUP_MS = 1800;
const INSTANT = { duration: 0 };

/**
 * Real content units (copy, media, rows) — not layout shells.
 * Sorted top→bottom so they drop in reading order.
 */
const CASCADE_SELECTOR = [
  "h1",
  "h2",
  "h3",
  "h4",
  "p",
  "img",
  "picture",
  "figure",
  "blockquote",
  "li",
  "aside",
  "input",
  ".back-home-link",
  ".bookshelf-quote",
  ".bookshelf-hero",
  ".bookshelf-filters",
  ".bookshelf-search-row",
  ".bookshelf-count",
  ".bookshelf-head-row",
  ".bookshelf-row",
  ".bookshelf-credits",
  ".bookshelf-pagination",
  ".note-box",
  ".life-goal-box",
  ".about-page__link",
  ".about-carousel",
  ".about-page__title",
  ".about-page__note",
  ".brand-name",
  ".status-widget",
  ".home-feed__section-head",
  ".home-feed-card",
  ".home-feed__row",
  ".home-feed__rail",
  ".home-feed__more",
].join(",");

/**
 * Fixed chrome that must never join the content cascade. The mobile drawer
 * stays mounted on small screens and hides via translateX(-100%), so
 * getBoundingClientRect() still reports it as "visible" — tagging it lets
 * the drop-in animation override its off-screen transform and the closed
 * drawer visibly slides open on every page transition.
 */
const CASCADE_IGNORE_SELECTOR = ".mobile-sidebar, .mobile-sidebar-overlay";

function isCascadeEligible(el) {
  return el instanceof HTMLElement && !el.closest(CASCADE_IGNORE_SELECTOR);
}

function isVisible(el) {
  if (!(el instanceof HTMLElement)) return false;
  const style = window.getComputedStyle(el);
  if (style.display === "none" || style.visibility === "hidden") return false;
  if (parseFloat(style.opacity) === 0) return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 2 && rect.height > 2;
}

function pickVisible(root, selector) {
  const el = root.querySelector(selector);
  return el && isVisible(el) ? el : null;
}

/** Bookshelf: deliberate reading-order cascade — chrome, then each table row. */
function collectBookshelfCascade(root) {
  const nodes = [];
  const add = (el) => {
    if (el && !nodes.includes(el)) nodes.push(el);
  };

  add(pickVisible(root, ".bookshelf-chrome .back-home-link") || pickVisible(root, ".back-home-link"));
  add(pickVisible(root, ".bookshelf-hero"));
  add(pickVisible(root, ".bookshelf-quote"));
  add(pickVisible(root, ".bookshelf-filters"));
  add(pickVisible(root, ".bookshelf-search-row"));
  add(pickVisible(root, ".bookshelf-count"));
  add(pickVisible(root, ".bookshelf-head-row"));

  const rows = [...root.querySelectorAll("tbody tr.bookshelf-row")].filter(isVisible);
  // Waterfall enough rows to feel full, without an endless wait.
  rows.slice(0, 32).forEach(add);

  add(pickVisible(root, ".bookshelf-pagination"));
  add(pickVisible(root, ".bookshelf-credits"));

  return nodes;
}

function collectCascadeNodes(root) {
  if (!root) return [];

  if (root.querySelector(".bookshelf-hero, .bookshelf-row")) {
    return collectBookshelfCascade(root);
  }

  const found = [...root.querySelectorAll(CASCADE_SELECTOR)].filter(
    (el) => isVisible(el) && isCascadeEligible(el)
  );

  const selected = found.filter((el) => {
    if (el.matches(".bookshelf-row, .bookshelf-head-row, tr, .home-feed-card"))
      return true;
    return !found.some(
      (other) =>
        other !== el &&
        other.contains(el) &&
        !other.matches(".bookshelf-row, .bookshelf-head-row, tr, .home-feed-card")
    );
  });

  const leaves = selected.filter(
    (el) =>
      !selected.some(
        (other) =>
          other !== el &&
          el.contains(other) &&
          !el.matches(".bookshelf-row, .bookshelf-head-row, tr, .home-feed-card")
      )
  );

  leaves.sort((a, b) => {
    const ar = a.getBoundingClientRect();
    const br = b.getBoundingClientRect();
    const dy = ar.top - br.top;
    if (Math.abs(dy) > 4) return dy;
    return ar.left - br.left;
  });

  return leaves.slice(0, 40);
}

/**
 * Soft veil covers → swap → veil lifts while text/images drop in top→bottom.
 */
const AnimatedLayout = () => {
  const { theme } = useTheme();
  const location = useLocation();
  const navigationType = useNavigationType();
  const outlet = useOutlet();
  const prefersReducedMotion = useReducedMotion();

  const targetKey = getTransitionKey(location.pathname);

  const [activeKey, setActiveKey] = useState(targetKey);
  const [activeOutlet, setActiveOutlet] = useState(outlet);
  const [phase, setPhase] = useState("idle");
  const [veilOpacity, setVeilOpacity] = useState(0);
  const [veilTween, setVeilTween] = useState(INSTANT);
  const [entering, setEntering] = useState(false);

  const phaseRef = useRef("idle");
  const pendingRef = useRef(null);
  const activeKeyRef = useRef(activeKey);
  const cascadeRef = useRef(null);
  const taggedRef = useRef([]);
  const cleanupTimerRef = useRef(null);
  const cascadeGenerationRef = useRef(0);
  // Scroll positions by history-entry key, recorded against the
  // entry actually on screen (activeLocationKeyRef), so a POP can
  // restore where the reader was instead of jumping to the top.
  const scrollPositionsRef = useRef({});
  const activeLocationKeyRef = useRef(location.key);
  const previousPathnameRef = useRef(location.pathname);

  useEffect(() => {
    activeKeyRef.current = activeKey;
  }, [activeKey]);

  const setPhaseSafe = useCallback((next) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const clearCascade = useCallback(() => {
    taggedRef.current.forEach((el) => {
      el.classList.remove("page-cascade-item");
      el.style.removeProperty("--cascade-i");
    });
    taggedRef.current = [];
  }, []);

  const armCascade = useCallback(() => {
    clearCascade();
    const nodes = collectCascadeNodes(cascadeRef.current);
    nodes.forEach((el, i) => {
      el.style.setProperty("--cascade-i", String(Math.min(i, CASCADE_INDEX_CAP)));
      el.classList.add("page-cascade-item");
    });
    taggedRef.current = nodes;
  }, [clearCascade]);

  const cancelCascadeCleanup = useCallback(() => {
    if (cleanupTimerRef.current !== null) {
      window.clearTimeout(cleanupTimerRef.current);
      cleanupTimerRef.current = null;
    }
  }, []);

  // Record scroll against the entry on screen, for POP restoration.
  useEffect(() => {
    const onScroll = () => {
      scrollPositionsRef.current[activeLocationKeyRef.current] = window.scrollY;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const focusRouteHeading = useCallback(() => {
    const root = cascadeRef.current;
    if (!root) return;
    const target =
      root.querySelector("h1") || root.querySelector("main, [role='main']");
    if (!(target instanceof HTMLElement)) return;
    if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
  }, []);

  // Scroll + focus for a landed navigation. POP restores the saved
  // position and leaves focus alone; PUSH/REPLACE go to the top and
  // move focus to the new page's heading/main so keyboard and
  // screen-reader users start at the new content, not the old link.
  const settleNavigation = useCallback(
    (entryKey, navType) => {
      activeLocationKeyRef.current = entryKey;
      if (navType === "POP") {
        const saved = scrollPositionsRef.current[entryKey];
        if (typeof saved === "number") {
          requestAnimationFrame(() => window.scrollTo(0, saved));
        }
        return;
      }
      window.scrollTo(0, 0);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => focusRouteHeading());
      });
    },
    [focusRouteHeading]
  );

  const swapTo = useCallback(
    (key, nextOutlet, entryKey, navType) => {
      cancelCascadeCleanup();
      cascadeGenerationRef.current += 1;
      clearCascade();
      setActiveKey(key);
      setActiveOutlet(nextOutlet);
      settleNavigation(entryKey, navType);
      // Back/forward swaps land immediately, without the drop-in.
      setEntering(navType !== "POP");
      if (navType !== "POP") {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => armCascade());
        });
      }
    },
    [armCascade, cancelCascadeCleanup, clearCascade, settleNavigation]
  );

  useEffect(() => {
    const pathnameChanged = previousPathnameRef.current !== location.pathname;
    previousPathnameRef.current = location.pathname;

    if (prefersReducedMotion) {
      const routeChanged = targetKey !== activeKeyRef.current || pathnameChanged;
      cancelCascadeCleanup();
      clearCascade();
      setActiveKey(targetKey);
      setActiveOutlet(outlet);
      setVeilTween(INSTANT);
      setVeilOpacity(0);
      setEntering(false);
      setPhaseSafe("idle");
      pendingRef.current = null;
      // Only a real route change settles scroll/focus — not the
      // first render, and not same-page outlet updates.
      if (routeChanged) settleNavigation(location.key, navigationType);
      else activeLocationKeyRef.current = location.key;
      return;
    }

    if (targetKey === activeKeyRef.current) {
      if (phaseRef.current === "idle") {
        setActiveOutlet(outlet);
        // Same transition key (e.g. bookshelf list <-> detail): no
        // veil, as before, but POP still restores scroll and a
        // forward navigation still lands at the top with focus.
        if (pathnameChanged) settleNavigation(location.key, navigationType);
        else activeLocationKeyRef.current = location.key;
      }
      return;
    }

    // Back/forward: skip the veil entirely and swap now, restoring
    // the saved scroll position for that history entry.
    if (navigationType === "POP") {
      pendingRef.current = null;
      setVeilTween(INSTANT);
      setVeilOpacity(0);
      setPhaseSafe("idle");
      swapTo(targetKey, outlet, location.key, navigationType);
      return;
    }

    pendingRef.current = {
      key: targetKey,
      outlet,
      entryKey: location.key,
      navType: navigationType,
    };

    if (phaseRef.current !== "idle") return;

    cancelCascadeCleanup();
    setPhaseSafe("cover");
    setVeilTween(COVER);
    setVeilOpacity(1);
  }, [
    targetKey,
    outlet,
    location.key,
    location.pathname,
    navigationType,
    prefersReducedMotion,
    setPhaseSafe,
    clearCascade,
    cancelCascadeCleanup,
    settleNavigation,
    swapTo,
  ]);

  const handleVeilComplete = useCallback(() => {
    if (phaseRef.current === "cover") {
      const next = pendingRef.current;
      pendingRef.current = null;
      if (next) swapTo(next.key, next.outlet, next.entryKey, next.navType);
      setPhaseSafe("reveal");
      setVeilTween(REVEAL);
      setVeilOpacity(0);
      return;
    }

    if (phaseRef.current === "reveal") {
      setVeilTween(INSTANT);
      setVeilOpacity(0);

      if (pendingRef.current) {
        cancelCascadeCleanup();
        setPhaseSafe("cover");
        requestAnimationFrame(() => {
          setVeilTween(COVER);
          setVeilOpacity(1);
        });
        return;
      }
      // Let cascade finish, then clean classes. The generation
      // guard (plus clearing on the next swap/cover) means this
      // timer can never strip a second navigation's cascade.
      const generation = cascadeGenerationRef.current;
      cancelCascadeCleanup();
      cleanupTimerRef.current = window.setTimeout(() => {
        cleanupTimerRef.current = null;
        if (cascadeGenerationRef.current !== generation) return;
        setEntering(false);
        clearCascade();
      }, CASCADE_CLEANUP_MS);
      setPhaseSafe("idle");
    }
  }, [cancelCascadeCleanup, clearCascade, setPhaseSafe, swapTo]);

  useEffect(
    () => () => {
      cancelCascadeCleanup();
      clearCascade();
    },
    [cancelCascadeCleanup, clearCascade]
  );

  if (prefersReducedMotion) {
    return (
      <div className="page-transition" ref={cascadeRef}>
        {outlet}
      </div>
    );
  }

  return (
    <div className="page-transition">
      <div
        ref={cascadeRef}
        className={`page-transition__page${entering ? " is-entering" : ""}`}
        key={activeKey}
      >
        {activeOutlet}
      </div>

      <motion.div
        // Pointer is blocked only while covering (0.24s); during
        // reveal the page underneath is already usable.
        className={`page-transition__veil${phase === "cover" ? " page-transition__veil--active" : ""}`}
        style={{
          // Solid site ground — never a frosted white sheet over content.
          backgroundColor: theme.colors.background,
          backgroundImage: `
            radial-gradient(ellipse at 20% 30%, ${theme.colors.backgroundAccentPrimary} 0%, transparent 55%),
            radial-gradient(ellipse at 80% 70%, ${theme.colors.backgroundAccentSecondary} 0%, transparent 55%)
          `,
        }}
        initial={false}
        animate={{ opacity: veilOpacity }}
        transition={veilTween}
        onAnimationComplete={handleVeilComplete}
        aria-hidden="true"
      />
    </div>
  );
};

export default AnimatedLayout;
