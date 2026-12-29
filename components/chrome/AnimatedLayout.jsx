"use client";

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { useReducedMotion } from "framer-motion";
import { useTheme } from "@/components/theme/ThemeContext";
import "./AnimatedLayout.css";

// Layout effect on the client (hold the old page / pin scroll before
// paint), plain effect during SSR.
const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

// Next is configured with trailingSlash: true, so usePathname returns
// "/ramya/" where CRA's location.pathname was "/ramya". Normalize to
// the CRA shape so transition keys and scroll records match CRA.
function normalizePathname(pathname) {
  if (!pathname || pathname === "/") return "/";
  return pathname.replace(/\/+$/, "") || "/";
}

/** Top-level pages only — bookshelf list/detail share one transition. */
function getTransitionKey(pathname) {
  if (pathname.startsWith("/recent-reads")) return "/recent-reads";
  if (pathname.startsWith("/deep-dive")) return "/deep-dive";
  return pathname;
}

// Veil is a plain div with a CSS opacity transition, not a
// framer-motion animate: style opacity applies at paint, while a
// motion value needs a JS animation tick — in sparse-frame
// conditions that tick landed after the new page had painted,
// recreating the flash on programmatic (palette) navigations.
const COVER = { duration: 240, ease: "cubic-bezier(0.4, 0, 0.2, 1)" };
const REVEAL = { duration: 400, ease: "cubic-bezier(0.22, 1, 0.36, 1)" };
// Cascade stagger is capped so the last item is not still dropping
// seconds after navigation (see armCascade).
const CASCADE_INDEX_CAP = 20;
const CASCADE_CLEANUP_MS = 1800;
const INSTANT = { duration: 0, ease: "linear" };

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
  ".deep-dive-card",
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
    if (el.matches(".bookshelf-row, .bookshelf-head-row, tr, .home-feed-card, .deep-dive-card"))
      return true;
    return !found.some(
      (other) =>
        other !== el &&
        other.contains(el) &&
        !other.matches(".bookshelf-row, .bookshelf-head-row, tr, .home-feed-card, .deep-dive-card")
    );
  });

  const leaves = selected.filter(
    (el) =>
      !selected.some(
        (other) =>
          other !== el &&
          el.contains(other) &&
          !el.matches(".bookshelf-row, .bookshelf-head-row, tr, .home-feed-card, .deep-dive-card")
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
/**
 * Next.js port notes (CRA used react-router's useLocation /
 * useNavigationType / useOutlet):
 * - The "outlet" is simply the children element. Unlike CRA's
 *   useOutlet, holding the previous children element in state does
 *   NOT hold the old page: Next reuses the same children element
 *   object across navigations and it re-renders as the new route
 *   the moment navigation commits (verified by frame capture:
 *   new page fully visible at veil opacity 0, then veil covers,
 *   then cascade — the preview→blank→animate flash). So the veil
 *   must cover BEFORE navigation commits: internal anchor clicks
 *   are intercepted (capture phase), the veil covers the still-
 *   mounted old page, and only then router.push runs. Programmatic
 *   pushes that bypass anchors (command palette) commit uncovered;
 *   for those the render itself derives a hidden container +
 *   instant opaque veil whenever targetKey !== activeKey, and the
 *   layout effect swaps/arms the cascade pre-paint, so the new
 *   page still never paints untagged.
 * - Next has no navigation type, so POP is detected from the popstate
 *   event: it fires before usePathname updates, and we remember the
 *   pathname it landed on. A pathname change to that target is a POP;
 *   anything else is treated as PUSH (REPLACE is indistinguishable and
 *   CRA handled PUSH/REPLACE identically anyway).
 * - Next has no history-entry key, so scroll positions are recorded
 *   per pathname instead of per history entry. Two entries for the
 *   same pathname share one saved position, and query/hash-only
 *   changes do not settle scroll/focus (CRA settled on location.key
 *   changes only when the pathname changed too, so this matches for
 *   pathname purposes; hash scrolling is left to Next/the browser).
 * - Next scrolls to the top itself on forward navigation. During the
 *   veil cover we pin scroll to where the old page was (see the scroll
 *   listener), then settle to the top at swap, as CRA did. If Next
 *   scrolls after the swap in some edge case, the settle already put
 *   us at the top, so the result is the same.
 * - External/mailto/hash-only links, cmd/ctrl/shift/alt-clicks,
 *   middle clicks, target=_blank and same-transition-key links
 *   (bookshelf list↔detail drawer, deep-dive index↔article) are
 *   never intercepted and behave exactly as Next defaults.
 */
const AnimatedLayout = ({ children }) => {
  const { theme } = useTheme();
  const pathname = normalizePathname(usePathname() ?? "/");
  const router = useRouter();
  const outlet = children;
  const reducedMotion = useReducedMotion();
  // SSR cannot know the reduced-motion preference, so the first render
  // matches the exported (non-reduced) structure and the preference
  // applies from mount, before any navigation can happen.
  const [mounted, setMounted] = useState(false);
  useIsomorphicLayoutEffect(() => {
    setMounted(true);
  }, []);
  const prefersReducedMotion = mounted && reducedMotion;

  const targetKey = getTransitionKey(pathname);

  const [activeKey, setActiveKey] = useState(targetKey);
  const [activeOutlet, setActiveOutlet] = useState(outlet);
  const [phase, setPhase] = useState("idle");
  const [veilOpacity, setVeilOpacity] = useState(0);
  const [veilTween, setVeilTween] = useState(INSTANT);
  const [entering, setEntering] = useState(false);
  // True only between a forward swap committing and its cascade being
  // armed in the layout effect below. While true the page container
  // renders at opacity 0 (see AnimatedLayout.css), so the new page
  // can never paint visible-but-untagged — the old double-rAF arming
  // let the veil lift over a fully visible page for a few frames,
  // which then blanked when the cascade classes landed.
  const [cascadePending, setCascadePending] = useState(false);

  const phaseRef = useRef("idle");
  // Intercepted anchor navigation waiting for the veil to cover
  // ({ href, key, pushed }) — see port notes.
  const pendingNavRef = useRef(null);
  const coverTimeoutRef = useRef(null);
  // What the veil is animating toward, so onAnimationComplete can
  // tell a finished reveal (→0) from an instant guard jump (→1).
  const veilTargetRef = useRef(0);
  const activeKeyRef = useRef(activeKey);
  const cascadeRef = useRef(null);
  const taggedRef = useRef([]);
  const cleanupTimerRef = useRef(null);
  const cascadeGenerationRef = useRef(0);
  // Scroll positions by history-entry key, recorded against the
  // entry actually on screen (activeLocationKeyRef), so a POP can
  // restore where the reader was instead of jumping to the top.
  const scrollPositionsRef = useRef({});
  const activeLocationKeyRef = useRef(pathname);
  const previousPathnameRef = useRef(pathname);
  // Pathname the last popstate landed on, consumed by the transition
  // effect when usePathname catches up (see port notes above).
  const popTargetRef = useRef(null);
  // Scroll position of the page on screen, pinned during veil cover.
  const heldScrollRef = useRef(null);
  const lastScrollRef = useRef(0);

  useEffect(() => {
    const onPopState = () => {
      popTargetRef.current = normalizePathname(window.location.pathname);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    activeKeyRef.current = activeKey;
  }, [activeKey]);

  const setPhaseSafe = useCallback((next) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const setVeil = useCallback((opacity, tween) => {
    veilTargetRef.current = opacity;
    setVeilTween(tween);
    setVeilOpacity(opacity);
  }, []);

  const cancelCoverTimeout = useCallback(() => {
    if (coverTimeoutRef.current !== null) {
      window.clearTimeout(coverTimeoutRef.current);
      coverTimeoutRef.current = null;
    }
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
  // Only while the URL still matches the page on screen: Next scrolls
  // to the top as soon as the URL changes, and that scroll must not
  // overwrite the old page's saved position before the veil swaps.
  // While the veil is covering, pin scroll to the held position so
  // Next's scroll-to-top does not visibly jump the old page.
  useEffect(() => {
    const onScroll = () => {
      if (
        phaseRef.current === "cover" &&
        heldScrollRef.current !== null &&
        window.scrollY !== heldScrollRef.current
      ) {
        window.scrollTo(0, heldScrollRef.current);
        return;
      }
      if (normalizePathname(window.location.pathname) !== activeLocationKeyRef.current) {
        return;
      }
      lastScrollRef.current = window.scrollY;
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
      heldScrollRef.current = null;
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
      // Forward swaps commit hidden (cascadePending) and the layout
      // effect below arms the cascade synchronously, pre-paint, in
      // the same commit — before the veil's first reveal frame can
      // paint. No rAF gap in which the new page shows untagged.
      setEntering(navType !== "POP");
      setCascadePending(navType !== "POP");
    },
    [cancelCascadeCleanup, clearCascade, settleNavigation]
  );

  // Arm the cascade in the swap commit itself. Layout effects run
  // after DOM mutations but before paint, and the setCascadePending
  // update flushes synchronously, so the first painted frame of the
  // new page already has its cascade items tagged (animation fill
  // holds them at opacity 0 through their stagger delay) under a
  // still-opaque veil. The container's pending opacity: 0 does not
  // affect collectCascadeNodes: isVisible reads each element's own
  // computed opacity, which opacity on an ancestor does not change.
  useIsomorphicLayoutEffect(() => {
    if (!cascadePending) return;
    try {
      armCascade();
    } finally {
      setCascadePending(false);
    }
  }, [cascadePending, activeKey, activeOutlet, armCascade]);

  // Intercept internal anchor clicks BEFORE Next commits the
  // navigation, cover the still-mounted old page with the veil,
  // and only push once the veil is opaque (handleVeilComplete).
  // This is the only way to keep the CRA sequence — veil covers
  // old page → swap → cascade — because the children element
  // cannot be held (see port notes). Capture phase so this runs
  // before Next Link's own click handler; stopPropagation keeps
  // Next from navigating early. Anything not plainly an internal
  // same-tab page change is left to the browser/Next untouched.
  useEffect(() => {
    if (prefersReducedMotion) return undefined;
    const onClick = (event) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (phaseRef.current === "cover") return;
      const anchor = event.target instanceof Element
        ? event.target.closest("a[href]")
        : null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;
      let url;
      try {
        url = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return;
      const destPath = normalizePathname(url.pathname);
      const destKey = getTransitionKey(destPath);
      // Same page, hash-only, or same transition key (bookshelf
      // drawer, deep-dive article): no veil, Next default.
      if (destKey === activeKeyRef.current) return;
      if (destPath === normalizePathname(window.location.pathname)) return;

      event.preventDefault();
      event.stopPropagation();
      cancelCascadeCleanup();
      // Pin the old page where it sits while the veil covers; the
      // scroll listener holds it until the swap settles to top.
      heldScrollRef.current = window.scrollY;
      pendingNavRef.current = {
        href: `${url.pathname}${url.search}${url.hash}`,
        key: destKey,
        pushed: false,
      };
      setPhaseSafe("cover");
      setVeil(1, COVER);
      // Safety: if the push never lands (failed fetch, user hits
      // back mid-cover), lift the veil instead of stranding it.
      cancelCoverTimeout();
      coverTimeoutRef.current = window.setTimeout(() => {
        coverTimeoutRef.current = null;
        if (phaseRef.current !== "cover" || !pendingNavRef.current) return;
        pendingNavRef.current = null;
        heldScrollRef.current = null;
        setPhaseSafe("reveal");
        setVeil(0, REVEAL);
      }, 6000);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [prefersReducedMotion, cancelCascadeCleanup, cancelCoverTimeout, setPhaseSafe, setVeil]);

  useIsomorphicLayoutEffect(() => {
    const pathnameChanged = previousPathnameRef.current !== pathname;
    const previousPathname = previousPathnameRef.current;
    previousPathnameRef.current = pathname;
    // Consume the popstate target only on a real pathname change, so a
    // hash-only popstate cannot poison the next forward navigation.
    let navigationType = "PUSH";
    if (pathnameChanged && popTargetRef.current !== null) {
      if (popTargetRef.current === pathname) navigationType = "POP";
      popTargetRef.current = null;
    }
    const location = { pathname, key: pathname };

    if (prefersReducedMotion) {
      const routeChanged = targetKey !== activeKeyRef.current || pathnameChanged;
      cancelCascadeCleanup();
      cancelCoverTimeout();
      clearCascade();
      setActiveKey(targetKey);
      setActiveOutlet(outlet);
      setVeil(0, INSTANT);
      setEntering(false);
      setCascadePending(false);
      setPhaseSafe("idle");
      pendingNavRef.current = null;
      // Only a real route change settles scroll/focus — not the
      // first render, and not same-page outlet updates.
      // Bookshelf list <-> detail is a drawer over the same page:
      // never settle to top / steal focus on forward nav.
      const readsDrawerNav =
        navigationType !== "POP" &&
        previousPathname?.startsWith("/recent-reads") &&
        pathname.startsWith("/recent-reads");
      if (routeChanged && !readsDrawerNav) settleNavigation(location.key, navigationType);
      else activeLocationKeyRef.current = location.key;
      return;
    }

    if (targetKey === activeKeyRef.current) {
      if (phaseRef.current === "cover" && pendingNavRef.current?.pushed && pathnameChanged) {
        // The intercepted push landed back on the page already on
        // screen: abandon the transition, lift the veil.
        pendingNavRef.current = null;
        cancelCoverTimeout();
        heldScrollRef.current = null;
        setPhaseSafe("reveal");
        setVeil(0, REVEAL);
        return;
      }
      if (phaseRef.current === "idle") {
        setActiveOutlet(outlet);
        // Same transition key (e.g. bookshelf list <-> detail): no
        // veil. Bookshelf drawer nav preserves scroll/focus exactly
        // (forward); POP still restores saved scroll.
        const readsDrawerNav =
          navigationType !== "POP" &&
          previousPathname?.startsWith("/recent-reads") &&
          pathname.startsWith("/recent-reads");
        if (pathnameChanged && !readsDrawerNav) settleNavigation(location.key, navigationType);
        else activeLocationKeyRef.current = location.key;
      }
      return;
    }

    // Back/forward: skip the veil entirely and swap now, restoring
    // the saved scroll position for that history entry. The render
    // guard hid the container for this commit; swapTo flushes
    // pre-paint, so no blank frame paints.
    if (navigationType === "POP") {
      pendingNavRef.current = null;
      cancelCoverTimeout();
      setVeil(0, INSTANT);
      setPhaseSafe("idle");
      swapTo(targetKey, outlet, location.key, navigationType);
      return;
    }

    // Forward navigation committed. Two ways in:
    // 1. Intercepted anchor: veil already opaque over the old
    //    page, swap underneath it and reveal into the cascade.
    // 2. Uncovered commit (palette router.push, missed source):
    //    the render guard already hid the container and snapped
    //    the veil opaque for this commit; swap/arm pre-paint,
    //    hold the opaque veil one painted frame, then reveal.
    // Either way the new page never paints visible-but-untagged.
    const intercepted = pendingNavRef.current?.key === targetKey;
    pendingNavRef.current = null;
    cancelCoverTimeout();
    swapTo(targetKey, outlet, location.key, navigationType);
    setPhaseSafe("reveal");
    if (intercepted) {
      setVeil(0, REVEAL);
    } else {
      setVeil(1, INSTANT);
      requestAnimationFrame(() => {
        if (phaseRef.current === "reveal" && veilTargetRef.current === 1) {
          setVeil(0, REVEAL);
        }
      });
    }
  }, [
    targetKey,
    outlet,
    pathname,
    prefersReducedMotion,
    setPhaseSafe,
    setVeil,
    clearCascade,
    cancelCascadeCleanup,
    cancelCoverTimeout,
    settleNavigation,
    swapTo,
  ]);

  // transitionend can be swallowed (interrupted transition, tab
  // hidden mid-cover); a duration+slack timeout drives the same
  // completion path, whichever fires first. Both are idempotent:
  // cover pushes once (pending.pushed), reveal cleanup is
  // generation-guarded and phase moves to idle.
  useEffect(() => {
    if (phase === "cover") {
      const t = window.setTimeout(() => handleVeilComplete(), COVER.duration + 80);
      return () => window.clearTimeout(t);
    }
    if (phase === "reveal" && veilTargetRef.current === 0) {
      const t = window.setTimeout(() => handleVeilComplete(), REVEAL.duration + 80);
      return () => window.clearTimeout(t);
    }
    return undefined;
    // veilOpacity in deps so the reveal timer arms when the
    // uncovered-commit path flips the target 1 -> 0.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, veilOpacity]);

  const handleVeilComplete = useCallback(() => {
    if (phaseRef.current === "cover") {
      const pending = pendingNavRef.current;
      if (pending && !pending.pushed) {
        // Veil is opaque over the old page: now navigate. The
        // commit lands under the veil; the transition effect
        // swaps and reveals when pathname catches up.
        pending.pushed = true;
        router.push(pending.href, { scroll: false });
      }
      return;
    }

    if (phaseRef.current === "reveal" && veilTargetRef.current === 0) {
      setVeil(0, INSTANT);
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
  }, [cancelCascadeCleanup, clearCascade, router, setPhaseSafe, setVeil]);

  useEffect(
    () => () => {
      cancelCascadeCleanup();
      cancelCoverTimeout();
      clearCascade();
    },
    [cancelCascadeCleanup, cancelCoverTimeout, clearCascade]
  );

  if (prefersReducedMotion) {
    return (
      <div className="page-transition" ref={cascadeRef}>
        {outlet}
      </div>
    );
  }

  // A forward commit that arrived without the veil pre-covering
  // (palette push) or whose swap has not landed yet: hide the
  // container and snap the veil opaque in this very render, so
  // the new page cannot paint before the cascade is armed. The
  // layout effect above resolves it pre-paint (swap + reveal, or
  // POP swap), so this state normally never paints at all; when
  // it does (uncovered commit), what paints is the veil ground,
  // never the untagged page.
  const commitUncovered = targetKey !== activeKey && phase !== "cover";

  return (
    <div className="page-transition">
      <div
        ref={cascadeRef}
        className={`page-transition__page${entering ? " is-entering" : ""}${cascadePending || targetKey !== activeKey ? " is-cascade-pending" : ""}`}
        key={activeKey}
      >
        {activeOutlet}
      </div>

      <div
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
          opacity: commitUncovered ? 1 : veilOpacity,
          transition: commitUncovered
            ? "none"
            : `opacity ${veilTween.duration}ms ${veilTween.ease}`,
        }}
        onTransitionEnd={(event) => {
          if (event.propertyName === "opacity") handleVeilComplete();
        }}
        aria-hidden="true"
      />
    </div>
  );
};

export default AnimatedLayout;
