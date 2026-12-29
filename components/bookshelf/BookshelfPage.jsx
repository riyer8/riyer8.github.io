'use client';

import { useMemo, useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTheme } from '@/components/theme/ThemeContext';
import BackHomeLink from '@/components/BackHomeLink';
import MarkdownMath from './MarkdownMath';
import { FaStar } from 'react-icons/fa';
import bookshelfData from '@/lib/bookshelf/data/bookshelfData';
import Badge from './Badge';
import CollapsibleTags from './CollapsibleTags';
import FavoriteStars from './FavoriteStars';
import QuoteWidget from './QuoteWidget/QuoteWidget';
import { getFavoriteTier, titleToSlug } from '@/lib/bookshelf/bookshelfUtils';
import { countByKey, countFavoriteTiers, countTags, formatTagCount } from '@/lib/bookshelf/tagCounts';
import { categoryChipStyle } from '@/lib/bookshelf/categoryColors';
import './BookshelfPage.css';
import { useSiteToast } from '@/components/SiteToast';

// useLayoutEffect warns during Next prerender; on the client this is the
// real useLayoutEffect, so the anti-flash behavior below is unchanged.
const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

const DRAWER_EASE = [0.22, 1, 0.36, 1];
const DRAWER_SLIDE_MS = 380;

// Drawer continuity across route changes. The list and detail routes
// render this component from different page components
// (app/recent-reads/page.jsx vs [slug]/page.jsx), so React remounts
// it on every drawer open/close/step — instance refs/state do not
// survive. What must survive (captured scroll/focus, the opener, the
// slide's start time, an in-flight exit) lives at module scope,
// which persists across the remount within the same page load.
let pendingDrawerNav = null;
let drawerReturnFocusHref = null;
let lastDrawerItem = null;
let drawerOpenedAt = 0;
let exitingDrawer = null;
// List state (search/filters/sort/archives/page/expanded panel) gets
// the same module-scope continuity: snapshot on every change and on
// unmount, restored by the next mount. No restore flag: on browser
// back/forward the new mount renders before the old instance's
// cleanup could arm one. Instead, leaving the section clears the
// snapshot in that cleanup, so returning from elsewhere — and any
// fresh page load, including a direct detail URL (module state
// starts empty) — starts from defaults, exactly like CRA where
// leaving unmounted the page.
let savedListState = null;
const DEFAULT_LIST_STATE = {
  search: '',
  activeCategory: null,
  activeMedium: null,
  sortKey: 'dateAdded',
  sortDirection: 'desc',
  favoriteTier: null,
  activeTag: null,
  showArchives: false,
  currentPage: 1,
  categoriesExpanded: false,
};
const FAVORITE_TIERS = [1, 2, 3];
const starColor = (isDark, active) =>
  active ? '#fff' : (isDark ? '#FFD700' : '#000');

// dateAdded is stored as YYYY-MM-DD; render it for people, in UTC so the
// calendar day never shifts with the viewer's timezone.
const formatEntryDate = (value) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
  if (!match) return value;
  const [, year, month, day] = match.map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return value;
  }
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
};

// slug comes from the route (app/recent-reads/[slug]); null on the list
// route. Same component both places, but the two page components remount
// it on drawer navigation (see module-scope continuity above); list
// state is restored from the snapshot on those remounts so opening,
// closing, stepping, and browser back/forward keep the reader's
// search/filters/sort/archives/page — as CRA did.
const BookshelfPage = ({ slug = null }) => {
  const { theme } = useTheme();
  const prefersReducedMotion = useReducedMotion();
  const { showToast } = useSiteToast();

  const [initialListState] = useState(() =>
    savedListState
      ? { ...DEFAULT_LIST_STATE, ...savedListState }
      : DEFAULT_LIST_STATE
  );
  const [search, setSearch] = useState(initialListState.search);
  const [activeCategory, setActiveCategory] = useState(initialListState.activeCategory);
  const [activeMedium, setActiveMedium] = useState(initialListState.activeMedium);
  const [sortKey, setSortKey] = useState(initialListState.sortKey);
  const [sortDirection, setSortDirection] = useState(initialListState.sortDirection);
  const [favoriteTier, setFavoriteTier] = useState(initialListState.favoriteTier); // 1 | 2 | 3 | null
  const [activeTag, setActiveTag] = useState(initialListState.activeTag);
  const [showArchives, setShowArchives] = useState(initialListState.showArchives);
  const [currentPage, setCurrentPage] = useState(initialListState.currentPage);
  const [categoriesExpanded, setCategoriesExpanded] = useState(initialListState.categoriesExpanded);
  const itemsPerPage = 50;

  // Keep the snapshot current; drop it entirely when leaving the
  // section (see module-scope note above).
  const listStateRef = useRef(initialListState);
  listStateRef.current = {
    search,
    activeCategory,
    activeMedium,
    sortKey,
    sortDirection,
    favoriteTier,
    activeTag,
    showArchives,
    currentPage,
    categoriesExpanded,
  };
  useEffect(() => {
    savedListState = listStateRef.current;
  }, [search, activeCategory, activeMedium, sortKey, sortDirection, favoriteTier, activeTag, showArchives, currentPage, categoriesExpanded]);
  useEffect(() => {
    return () => {
      savedListState = window.location.pathname.startsWith('/recent-reads')
        ? listStateRef.current
        : null;
    };
  }, []);

  // Filter counts match the shown set: visible-only with archives off,
  // every entry with archives on.
  const countedEntries = useMemo(
    () => (showArchives ? bookshelfData : bookshelfData.filter(item => !item.archives)),
    [showArchives]
  );
  const categories = useMemo(() => Array.from(new Set(countedEntries.map(r => r.category).filter(Boolean))), [countedEntries]);
  const mediums = useMemo(() => Array.from(new Set(countedEntries.map(r => r.medium).filter(Boolean))), [countedEntries]);
  const tagCounts = useMemo(() => countTags(countedEntries), [countedEntries]);
  const categoryCounts = useMemo(() => countByKey(countedEntries, 'category'), [countedEntries]);
  const mediumCounts = useMemo(() => countByKey(countedEntries, 'medium'), [countedEntries]);
  const favoriteCounts = useMemo(() => countFavoriteTiers(countedEntries), [countedEntries]);

  const topCategories = useMemo(
    () =>
      Object.entries(categoryCounts)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 3)
        .map(([category]) => category),
    [categoryCounts]
  );

  const archiveCount = useMemo(
    () => bookshelfData.filter(item => item.archives).length,
    []
  );

  // Tiny stats strip: shelf-wide totals (archives excluded)
  const shelfStats = useMemo(() => {
    const entries = bookshelfData.filter(item => !item.archives);
    return {
      entries: entries.length,
      shelves: new Set(entries.map(r => r.category).filter(Boolean)).size,
    };
  }, []);

  const router = useRouter();
  // Scroll/focus preservation for drawer navigation. Opening, closing,
  // and stepping through entries are overlay actions on this list, not
  // page navigations: the list underneath must stay exactly where it
  // was. scroll:false stops Next itself from scrolling, but
  // AnimatedLayout still settles every pathname change — including
  // list <-> detail under its shared "/recent-reads" transition key —
  // by scrolling to the top and focusing the page heading. Until that
  // settle skips same-key drawer navigation, capture the position (and
  // where focus belongs) before navigating and re-assert both after
  // the route lands (see the slug layout effect below).
  const captureDrawerNav = useCallback((focusTarget, path) => {
    // The landing remount must restore this exact list state.
    savedListState = listStateRef.current;
    const pending = {
      scrollY: window.scrollY,
      focusTarget,
      path,
      at: Date.now(),
    };
    pendingDrawerNav = pending;
    // If the route never changes (e.g. navigating to the entry already
    // open), don't let a stale capture fire on a later navigation. The
    // slug effect also verifies the landed path matches, so this is
    // only a backstop.
    window.setTimeout(() => {
      if (pendingDrawerNav === pending) {
        pendingDrawerNav = null;
      }
    }, 30000);
  }, []);
  // Drawer navigation must not scroll the list underneath (CRA
  // react-router navigate kept scroll; Next router.push scrolls to top
  // unless scroll:false). Trailing slash matches the canonical routes.
  const navigate = useCallback(
    (path, focusTarget = null) => {
      const normalized = path.endsWith('/') ? path : `${path}/`;
      captureDrawerNav(focusTarget, normalized);
      router.push(normalized, { scroll: false });
    },
    [router, captureDrawerNav]
  );
  const routeItem = useMemo(() => {
    if (!slug) return null;
    const decodedSlug = decodeURIComponent(slug);
    return bookshelfData.find(r => titleToSlug(r.title) === decodedSlug) || null;
  }, [slug]);
  const [selectedItem, setSelectedItem] = useState(routeItem);
  const closeButtonRef = useRef(null);
  // An entry whose slide-out was interrupted by the close navigation
  // remounting this component: render it once more at the fraction of
  // the slide already travelled and animate the rest of the way out.
  // Also covers a browser-back close (no closeDetail call): the
  // drawer was open, no navigation was captured, and we landed on
  // the list.
  const [exitingState, setExitingState] = useState(() => {
    if (slug) return null;
    if (exitingDrawer && Date.now() - exitingDrawer.at < DRAWER_SLIDE_MS) {
      return {
        item: exitingDrawer.item,
        progress: (Date.now() - exitingDrawer.at) / DRAWER_SLIDE_MS,
      };
    }
    if (drawerOpenedAt && !pendingDrawerNav && lastDrawerItem) {
      exitingDrawer = { item: lastDrawerItem, at: Date.now() };
      drawerOpenedAt = 0;
      return { item: lastDrawerItem, progress: 0 };
    }
    return null;
  });
  const exitingItem = exitingState?.item || null;
  useEffect(() => {
    if (!exitingState) return undefined;
    const remaining = DRAWER_SLIDE_MS * (1 - exitingState.progress);
    const timer = window.setTimeout(
      () => setExitingState(null),
      remaining + 60
    );
    return () => window.clearTimeout(timer);
  }, [exitingState]);
  const drawerItem = selectedItem || exitingItem;
  // Slide continuity when the open navigation remounts mid-slide:
  // resume from the fraction already travelled instead of restarting
  // or snapping fully open. Already-open drawers (prev/next remount,
  // slide long finished) render in place. Cleared after mount so a
  // later open in this instance slides normally.
  const enterOverrideRef = useRef(null);
  if (enterOverrideRef.current === null && slug && drawerOpenedAt) {
    const elapsed = Date.now() - drawerOpenedAt;
    enterOverrideRef.current =
      elapsed < DRAWER_SLIDE_MS
        ? {
            x: `${Math.round(100 * (1 - elapsed / DRAWER_SLIDE_MS))}%`,
            opacity: elapsed / DRAWER_SLIDE_MS,
            duration: (DRAWER_SLIDE_MS - elapsed) / 1000,
          }
        : { x: 0, opacity: 1, duration: 0 };
  }
  useEffect(() => {
    const timer = window.setTimeout(() => {
      enterOverrideRef.current = null;
    }, DRAWER_SLIDE_MS + 200);
    return () => window.clearTimeout(timer);
  }, []);
  // The drawer portals to document.body in CRA; during Next prerender
  // there is no document, so render it inline (fixed-position CSS, same
  // place) for SSR/hydration, then move it into the portal after mount.
  const [portalReady, setPortalReady] = useState(false);
  const hasPortaledRef = useRef(false);
  useEffect(() => {
    setPortalReady(true);
  }, []);
  useEffect(() => {
    if (portalReady) hasPortaledRef.current = true;
  }, [portalReady]);
  // The inline->portal move remounts the drawer; suppress the slide-in
  // on that one remount so a deep-linked drawer does not animate twice.
  const suppressDrawerInitial = portalReady && !hasPortaledRef.current;

  useEffect(() => {
    if (routeItem) {
      setSelectedItem(routeItem);
    } else if (!slug) {
      setSelectedItem(null);
    }
  }, [routeItem, slug]);

  useEffect(() => {
    if (selectedItem) lastDrawerItem = selectedItem;
  }, [selectedItem]);

  // Re-assert the captured scroll position once a drawer navigation
  // lands. This child layout effect runs before AnimatedLayout's
  // (parent) settle-to-top, so restore in a microtask — after every
  // layout effect, before paint, so no frame ever shows the list at
  // the top — then keep re-asserting for a few frames and put focus
  // back where the drawer action left it (AnimatedLayout moves focus
  // to the heading on a double rAF; the third frame here runs after
  // that). POP navigations capture nothing and keep AnimatedLayout's
  // saved-position restoration.
  useIsomorphicLayoutEffect(() => {
    const pending = pendingDrawerNav;
    if (!pending) {
      // Browser-back/forward close: AnimatedLayout restores the saved
      // scroll position; just return focus to the opener in the new
      // list DOM, without scrolling to it.
      if (!slug && exitingItem && drawerReturnFocusHref) {
        const opener = document.querySelector(
          `.bookshelf-row a[href="${drawerReturnFocusHref}"]`
        );
        opener?.focus({ preventScroll: true });
      }
      return undefined;
    }
    pendingDrawerNav = null;
    // Only the navigation that was captured gets its position back; a
    // different landing (browser back/forward in between) keeps
    // AnimatedLayout's own restoration.
    const expectedSlug =
      pending.path === '/recent-reads/'
        ? null
        : pending.path.replace(/^\/recent-reads\//, '').replace(/\/$/, '');
    if ((slug || null) !== expectedSlug) return undefined;
    if (Date.now() - pending.at > 30000) return undefined;
    const restoreScroll = () => {
      if (window.scrollY !== pending.scrollY) {
        window.scrollTo(0, pending.scrollY);
      }
    };
    queueMicrotask(restoreScroll);
    let frames = 0;
    let raf = 0;
    const tick = () => {
      restoreScroll();
      frames += 1;
      if (frames < 3) {
        raf = requestAnimationFrame(tick);
        return;
      }
      const target =
        pending.focusTarget === 'close'
          ? closeButtonRef.current
          : pending.focusTarget?.href
            ? document.querySelector(
                `.bookshelf-row a[href="${pending.focusTarget.href}"]`
              )
            : pending.focusTarget?.label
              ? document.querySelector(
                  `.bookshelf-drawer [aria-label="${pending.focusTarget.label}"]`
                )
              : null;
      if (target instanceof HTMLElement && target.isConnected) {
        target.focus({ preventScroll: true });
      }
      restoreScroll();
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [slug]);


  const filtered = useMemo(() => {
    // Tokenized search: every word must match somewhere across the
    // entry's title/author/tags/notes/category/medium, so
    // "author topic" works even when no single field holds both.
    const searchTokens = search.trim().toLowerCase().split(/\s+/).filter(Boolean);

    return bookshelfData
      .filter(r => {
        // 1. Hide archived items unless the archives filter is on
        if (!showArchives && r.archives) return false;

        // 2. Apply other filters normally
        if (activeCategory && r.category !== activeCategory) return false;
        if (activeMedium && r.medium !== activeMedium) return false;
        if (favoriteTier && getFavoriteTier(r) !== favoriteTier) return false;
        if (activeTag && !(r.tags || []).includes(activeTag)) return false;

        // 3. Search matching across titles, notes, thoughts, and metadata
        if (searchTokens.length) {
          const haystack = [
            r.title,
            r.category,
            r.medium,
            r.author,
            r.tldr,
            r.thoughts,
            r.notes,
            (r.tags || []).join(' '),
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();

          if (!searchTokens.every((token) => haystack.includes(token))) return false;
        }

        return true;
      })
      .sort((a, b) => {
        let comparison = 0;

        if (sortKey === 'favorites') {
          comparison = getFavoriteTier(a) - getFavoriteTier(b);
        } else if (sortKey === 'dateAdded') {
          const dateA = a.dateAdded ? new Date(a.dateAdded) : new Date(0);
          const dateB = b.dateAdded ? new Date(b.dateAdded) : new Date(0);
          comparison = dateA - dateB;
        } else {
          const A = (a[sortKey] || '').toString().toLowerCase();
          const B = (b[sortKey] || '').toString().toLowerCase();
          comparison = A.localeCompare(B);
        }

        return sortDirection === 'asc' ? comparison : -comparison;
      });
  }, [search, activeCategory, activeMedium, sortKey, sortDirection, favoriteTier, activeTag, showArchives]);

  // Reset to page 1 when filters change — but not on mount, where the
  // restored page must survive the drawer remount.
  const filterSignature = [search, activeCategory, activeMedium, sortKey, sortDirection, favoriteTier, activeTag, showArchives].join('\u0000');
  const prevFilterSignatureRef = useRef(filterSignature);
  useEffect(() => {
    if (prevFilterSignatureRef.current !== filterSignature) {
      prevFilterSignatureRef.current = filterSignature;
      setCurrentPage(1);
    }
  }, [filterSignature]);

  // The favorites sort only applies while a favorite tier is active.
  // Clearing the tier from any other control (All, a category/medium/tag
  // chip) should restore the default date order instead of leaving the
  // list sorted favorites-first. useLayoutEffect (not useEffect) so the
  // reset happens before paint — otherwise the list flashes the
  // favorites-first order for a frame before settling on date order.
  useIsomorphicLayoutEffect(() => {
    if (favoriteTier === null && sortKey === 'favorites') {
      setSortKey('dateAdded');
      setSortDirection('desc');
    }
  }, [favoriteTier, sortKey]);

  // Calculate paginated data
  const paginatedData = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return filtered.slice(startIndex, endIndex);
  }, [filtered, currentPage, itemsPerPage]);

  const totalPages = Math.ceil(filtered.length / itemsPerPage);


  const handleHeaderSort = (key) => {
    if (sortKey === key) {
      if (sortDirection === 'asc') {
        setSortDirection('desc');
      } else if (sortDirection === 'desc') {
        // Cycle back to default sort (most recent dateAdded first)
        setSortKey('dateAdded');
        setSortDirection('desc');
      }
    } else {
      setSortKey(key);
      setSortDirection('asc');
    }
  };

  // Tags are a fourth filter dimension, kept mutually exclusive with
  // category / medium / favorites like the other filters.
  const handleTagToggle = (tag) => {
    const next = activeTag === tag ? null : tag;
    setActiveTag(next);
    if (next) {
      setActiveCategory(null);
      setActiveMedium(null);
      setFavoriteTier(null);
    }
  };

  // Page metadata (title/description/OG/JSON-LD) is server-rendered by
  // app/recent-reads/page.jsx and app/recent-reads/[slug]/page.jsx;
  // Next swaps it on drawer navigation. CRA set it here via
  // usePageMetadata with the same values.

  const closeDetail = useCallback(() => {
    // Remember the exiting entry: the route landing remounts this
    // component, which would otherwise cut the slide-out short.
    if (selectedItem) {
      exitingDrawer = { item: selectedItem, at: Date.now() };
    }
    drawerOpenedAt = 0;
    setSelectedItem(null);
    navigate(
      '/recent-reads',
      drawerReturnFocusHref ? { href: drawerReturnFocusHref } : null
    );
  }, [navigate, selectedItem]);

  // Open the drawer in place: show it immediately (the slide starts on
  // click, not when the route lands) and remember the opener's href —
  // the element itself is replaced when the route remounts the list —
  // so focus can return there on close.
  const openEntry = useCallback(
    (item, opener) => {
      drawerReturnFocusHref = opener?.getAttribute?.('href') || null;
      if (!selectedItem) drawerOpenedAt = Date.now();
      exitingDrawer = null;
      setSelectedItem(item);
      navigate(`/recent-reads/${titleToSlug(item.title)}`, 'close');
    },
    [navigate, selectedItem]
  );

  // Flip through entries without closing the drawer. Follows the current
  // filter/sort order; falls back to full shelf order for deep-linked entries.
  const stepSelectedEntry = useCallback((delta) => {
    if (!selectedItem) return;
    const list = filtered.some(r => r.title === selectedItem.title)
      ? filtered
      : bookshelfData;
    const index = list.findIndex(r => r.title === selectedItem.title);
    if (index === -1 || list.length < 2) return;
    const next = list[(index + delta + list.length) % list.length];
    setSelectedItem(next);
    // Keep focus on the control that stepped (nav button, or the close
    // button when stepping by arrow key) instead of letting the route
    // settle move it to the page heading. By aria-label, since the
    // button element is replaced when the route remounts the drawer.
    const active = document.activeElement;
    const focusTarget =
      active instanceof HTMLElement &&
      active.closest('.bookshelf-drawer') &&
      active.getAttribute('aria-label')
        ? { label: active.getAttribute('aria-label') }
        : 'close';
    navigate(`/recent-reads/${titleToSlug(next.title)}`, focusTarget);
  }, [selectedItem, filtered, navigate]);

  const copyEntryLink = useCallback(
    async (event, item) => {
      event.preventDefault();
      event.stopPropagation();
      const path = `/recent-reads/${titleToSlug(item.title)}`;
      const url = `${window.location.origin}${path}/`;
      try {
        await navigator.clipboard.writeText(url);
        showToast("link copied!");
      } catch {
        navigate(path, 'close');
        showToast("link ready in the address bar");
      }
    },
    [navigate, showToast]
  );

  useEffect(() => {
    if (!selectedItem) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        closeDetail();
        return;
      }
      // Don't hijack arrows while scrolling the tag strip
      if (event.target.closest?.('.bookshelf-detail__tags')) return;
      if (event.key === "ArrowLeft") stepSelectedEntry(-1);
      else if (event.key === "ArrowRight") stepSelectedEntry(1);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [closeDetail, selectedItem, stepSelectedEntry]);

  // Scroll lock + focus, keyed on open/closed only: stepping to the
  // next entry must not unlock/relock (scrollbar flicker, layout
  // shift) or yank focus back to the close button.
  const drawerOpen = Boolean(selectedItem);
  useEffect(() => {
    if (!drawerOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    const previousPaddingRight = document.body.style.paddingRight;
    // Locking scroll removes the scrollbar, which widens the layout
    // and makes the list behind the drawer jump. Reserve exactly the
    // scrollbar's width as body padding first (same compensation as
    // the command palette / Now modal), then lock; restore both on
    // close.
    const scrollbarWidth =
      window.innerWidth - document.documentElement.clientWidth;
    if (scrollbarWidth > 0) {
      const currentPaddingRight =
        parseFloat(window.getComputedStyle(document.body).paddingRight) || 0;
      document.body.style.paddingRight = `${currentPaddingRight + scrollbarWidth}px`;
    }
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = previousOverflow;
      document.body.style.paddingRight = previousPaddingRight;
      // Return focus to the opener without scrolling the list to it —
      // the list never moved. When a drawer navigation is in flight
      // the route landing replaces this DOM, so the pending-navigation
      // restore focuses the opener in the new list instead; this path
      // covers closes that stay in this instance. Only when focus is
      // still in the exiting drawer/backdrop or dropped to <body>.
      const active = document.activeElement;
      const opener =
        !pendingDrawerNav && drawerReturnFocusHref
          ? document.querySelector(
              `.bookshelf-row a[href="${drawerReturnFocusHref}"]`
            )
          : null;
      if (
        opener instanceof HTMLElement &&
        opener.isConnected &&
        (active === document.body ||
          active?.closest?.('.bookshelf-drawer, .bookshelf-drawer-backdrop'))
      ) {
        opener.focus({ preventScroll: true });
      }
    };
  }, [drawerOpen]);


  const tableStyle = {
    width: '100%',
    borderCollapse: 'collapse',
    fontFamily: theme.fonts?.base || 'var(--font-ui)',
    border: `1px solid ${theme.colors.border}`,
    borderRadius: '8px',
    overflow: 'hidden'
  };

  const thStyle = {
    textAlign: 'left',
    padding: '0.6rem 0.85rem',
    borderBottom: `1px solid ${theme.colors.border}`,
    color: theme.colors.textSecondary,
    fontSize: 'var(--text-meta)',
    userSelect: 'none'
  };

  const tdStyle = {
    padding: '0.65rem 0.85rem',
    borderBottom: `1px solid ${theme.colors.border}`,
    color: theme.colors.text,
    fontSize: 'var(--text-meta)',
    verticalAlign: 'middle',
    minWidth: 0
  };

  const headerStyle = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-start',
    marginBottom: '1rem'
  };

  const pageContainer = {
    // width:100% + border-box is load-bearing: this <main> is a flex
    // item in .page-transition__page (flex column), and with auto
    // side margins but no width it shrink-wraps to its content's
    // max-content size, capped at maxWidth. Collapsed filters let
    // it sit narrower than 1200px (large side margins); expanding
    // the filter row raised max-content past the cap, so the page
    // suddenly widened and the margins vanished. A definite width
    // makes the container min(1200px, viewport) in both states.
    width: '100%',
    maxWidth: '1200px',
    minWidth: 0,
    boxSizing: 'border-box',
    margin: 'var(--space-section) auto',
    padding: 'var(--space-card)',
    fontFamily: theme.fonts?.base || 'var(--font-ui)',
    fontSize: 'var(--text-meta)',
  };

  const panelLabelStyle = {
    color: theme.colors.textSecondary,
    fontSize: 'var(--text-meta)',
    fontWeight: 600,
    marginBottom: '0.4rem',
  };

  const panelTextStyle = {
    color: theme.colors.text,
    fontSize: 'var(--text-meta)',
    lineHeight: 'var(--leading-relaxed)',
  };

  const themeVars = {
    '--bs-text': theme.colors.text,
    '--bs-muted': theme.colors.textSecondary,
    '--bs-accent': theme.colors.accent,
    '--bs-border': theme.colors.border,
    '--bs-surface': theme.colors.cardBackground,
    '--bs-chip-bg': theme.isDarkMode ? 'rgba(255,255,255,0.03)' : '#fff',
    '--bs-input-bg': theme.isDarkMode ? 'rgba(255,255,255,0.02)' : '#fff',
    '--badge-tip-bg': theme.isDarkMode ? '#2a2a2a' : '#ffffff',
    '--badge-tip-fg': theme.colors.text,
    '--badge-tip-border': theme.colors.border,
  };

  const chipClass = (active) =>
    `bookshelf-chip${active ? ' bookshelf-chip--active' : ''}`;

  // "All" is only truthful when nothing is narrowing the list: search,
  // tag, archives, and favorites count just like category/medium.
  const allFiltersClear =
    !activeCategory &&
    !activeMedium &&
    !favoriteTier &&
    !activeTag &&
    !showArchives &&
    !search.trim();

  // Shared chip renderers so an active filter can stay visible (and
  // clearable) even while the extra-filters panel is collapsed — e.g.
  // a non-top category or a medium picked from a table cell, or
  // archives switched on and then collapsed away.
  const renderCategoryChip = (c) => (
    <button
      type="button"
      key={c}
      className={`${chipClass(activeCategory === c)} bookshelf-chip--cat`}
      style={categoryChipStyle(c, theme.isDarkMode, activeCategory === c)}
      aria-pressed={activeCategory === c}
      data-tooltip={formatTagCount(c, categoryCounts[c] || 0)}
      onClick={() => {
        setActiveCategory(prev => prev === c ? null : c);
        setActiveMedium(null);
        setFavoriteTier(null);
        setActiveTag(null);
      }}
    >
      {c}
    </button>
  );

  const renderMediumChip = (m) => (
    <button
      type="button"
      key={m}
      className={chipClass(activeMedium === m)}
      aria-pressed={activeMedium === m}
      data-tooltip={formatTagCount(m, mediumCounts[m] || 0)}
      onClick={() => {
        setActiveMedium(prev => prev === m ? null : m);
        setActiveCategory(null);
        setFavoriteTier(null);
        setActiveTag(null);
      }}
    >
      {m}
    </button>
  );

  const renderArchivesChip = () => (
    <button
      type="button"
      className={chipClass(showArchives)}
      onClick={() => setShowArchives(a => !a)}
      aria-pressed={showArchives}
    >
      archives
      <span style={{
        color: showArchives ? 'rgba(255,255,255,0.75)' : theme.colors.textSecondary,
        fontStyle: 'italic',
        fontWeight: 400,
      }}>
        {archiveCount}
      </span>
    </button>
  );

  // Sortable column header: aria-sort lives on the <th>, the actual
  // control is a real <button> so it is keyboard-focusable/operable.
  const renderSortHeader = (key, label, className, extraStyle) => (
    <th
      scope="col"
      className={className}
      aria-sort={sortKey === key ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
      style={{ ...thStyle, ...extraStyle }}
    >
      <button
        type="button"
        className="bookshelf-sort-button"
        onClick={() => handleHeaderSort(key)}
        aria-label={`Sort by ${label.toLowerCase()}`}
      >
        {label}
        {sortKey === key && (
          <span aria-hidden="true" style={{ fontSize: 'var(--text-caption)' }}>
            {sortDirection === 'asc' ? '↑' : '↓'}
          </span>
        )}
      </button>
    </th>
  );

  const enterOverride = prefersReducedMotion ? null : enterOverrideRef.current;
  const drawerTransitions = prefersReducedMotion
    ? { backdrop: { duration: 0 }, panel: { duration: 0 } }
    : enterOverride
      ? {
        backdrop: { duration: enterOverride.duration, ease: DRAWER_EASE },
        panel: { duration: enterOverride.duration, ease: DRAWER_EASE },
      }
      : {
        backdrop: { duration: 0.28, ease: DRAWER_EASE },
        panel: { duration: 0.38, ease: DRAWER_EASE },
      };
  const drawerExitingOnly = Boolean(exitingItem && !selectedItem);
  const exitingProgress = drawerExitingOnly ? exitingState.progress : 0;
  const exitingTransition =
    drawerExitingOnly && !prefersReducedMotion
      ? {
          duration: (DRAWER_SLIDE_MS * (1 - exitingProgress)) / 1000,
          ease: DRAWER_EASE,
        }
      : null;

  const drawer = (
        <AnimatePresence>
          {drawerItem ? (
            <motion.button
              key="bookshelf-backdrop"
              type="button"
              className="bookshelf-drawer-backdrop"
              aria-label="Close reading note"
              onClick={closeDetail}
              initial={
                suppressDrawerInitial
                  ? false
                  : {
                      opacity: drawerExitingOnly
                        ? 1 - exitingProgress
                        : enterOverride
                          ? enterOverride.opacity
                          : 0,
                    }
              }
              animate={{ opacity: drawerExitingOnly ? 0 : 1 }}
              exit={{ opacity: 0 }}
              transition={exitingTransition || drawerTransitions.backdrop}
            />
          ) : null}
          {drawerItem ? (
            <motion.div
              key="bookshelf-drawer"
              role="dialog"
              aria-modal="true"
              aria-labelledby="reading-note-title"
              className="bookshelf-drawer"
              style={themeVars}
              initial={
                prefersReducedMotion || suppressDrawerInitial
                  ? false
                  : {
                      x: drawerExitingOnly
                        ? `${Math.round(exitingProgress * 100)}%`
                        : enterOverride
                          ? enterOverride.x
                          : '100%',
                    }
              }
              animate={{ x: drawerExitingOnly ? '100%' : 0 }}
              exit={prefersReducedMotion ? undefined : { x: '100%' }}
              transition={exitingTransition || drawerTransitions.panel}
              onClick={(event) => event.stopPropagation()}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem' }}>
                  <div className="bookshelf-detail__heading">
                    <div className="bookshelf-detail__title-row">
                      <h2 id="reading-note-title" className="bookshelf-detail__title" style={{ color: theme.colors.text }}>{drawerItem.title}</h2>
                      <a
                        href={`/recent-reads/${titleToSlug(drawerItem.title)}/`}
                        className="bookshelf-entry-anchor"
                        aria-label={`Copy link to ${drawerItem.title}`}
                        onClick={(event) => copyEntryLink(event, drawerItem)}
                      >
                        #
                      </a>
                    </div>
                    {drawerItem.author ? (
                      <div className="bookshelf-detail__author" style={{ color: theme.colors.textSecondary }}>
                        by {drawerItem.author}
                      </div>
                    ) : null}
                  </div>

                  <div style={{ display: 'flex', gap: '0.25rem', alignItems: 'center' }}>
                    <button
                      type="button"
                      onClick={() => stepSelectedEntry(-1)}
                      aria-label="Previous entry"
                      title="Previous entry"
                      className="bookshelf-drawer__nav"
                    >
                      ‹
                    </button>
                    <button
                      type="button"
                      onClick={() => stepSelectedEntry(1)}
                      aria-label="Next entry"
                      title="Next entry"
                      className="bookshelf-drawer__nav"
                    >
                      ›
                    </button>
                    {drawerItem.url ? (
                      <a
                        href={drawerItem.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open the original source for ${drawerItem.title}`}
                        className="bookshelf-drawer__source"
                      >
                        ↗
                      </a>
                    ) : null}
                    <button
                      ref={closeButtonRef}
                      type="button"
                      onClick={closeDetail}
                      aria-label="Close reading note"
                      className="bookshelf-drawer__close"
                    >
                      ×
                    </button>
                  </div>
                </div>

                <div className="bookshelf-detail__meta-row">
                  {drawerItem.archives ? (
                    <span
                      style={{
                        fontSize: 'var(--text-caption)',
                        color: theme.colors.textSecondary,
                        fontStyle: 'italic',
                      }}
                    >
                      (archived)
                    </span>
                  ) : null}
                  {drawerItem.category ? (
                    <span
                      className="bookshelf-chip bookshelf-chip--cell bookshelf-chip--cat bookshelf-chip--static"
                      style={categoryChipStyle(drawerItem.category, theme.isDarkMode, false)}
                    >
                      {drawerItem.category}
                    </span>
                  ) : null}
                  {drawerItem.medium ? (
                    <span className="bookshelf-chip bookshelf-chip--cell bookshelf-chip--static">
                      {drawerItem.medium}
                    </span>
                  ) : null}
                  <FavoriteStars
                    item={drawerItem}
                    size={12}
                    color={theme.isDarkMode ? '#FFD700' : '#000'}
                  />
                </div>

                <div className="bookshelf-detail__metadata" style={{ color: theme.colors.textSecondary }}>
                  {(drawerItem.tags || []).length ? (
                    <CollapsibleTags
                      key={drawerItem.title}
                      className="bookshelf-detail__tags"
                      tags={drawerItem.tags}
                      activeTag={activeTag}
                      aria-label="Tags"
                      tabIndex={0}
                      onWheel={(event) => {
                        const element = event.currentTarget;
                        const delta = event.deltaX || event.deltaY;
                        const canScroll = delta > 0
                          ? element.scrollLeft + element.clientWidth < element.scrollWidth
                          : element.scrollLeft > 0;
                        if (canScroll) {
                          event.preventDefault();
                          element.scrollLeft += delta;
                        }
                      }}
                      renderTag={(tag) => (
                        <Badge
                          theme={theme}
                          count={tagCounts[tag] || 0}
                          active={activeTag === tag}
                          onClick={() => {
                            handleTagToggle(tag);
                            closeDetail();
                          }}
                        >
                          {tag}
                        </Badge>
                      )}
                    />
                  ) : null}
                  {drawerItem.dateAdded ? (
                    <time className="bookshelf-detail__date" dateTime={drawerItem.dateAdded}>
                      {formatEntryDate(drawerItem.dateAdded)}
                    </time>
                  ) : null}
                </div>

                {drawerItem.tldr && (
                  <div>
                    <div style={panelLabelStyle}>TL;DR</div>
                    <div style={panelTextStyle}>{drawerItem.tldr}</div>
                  </div>
                )}

                {drawerItem.thoughts && (
                  <div>
                    <div style={panelLabelStyle}>Thoughts</div>
                    <div style={panelTextStyle}>{drawerItem.thoughts}</div>
                  </div>
                )}

                {drawerItem.notes && (
                  <div
                    style={{
                      marginTop: '0.75rem',
                      marginBottom: '2rem',
                      padding: 16,
                      background: theme.isDarkMode ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.02)',
                      border: `4px solid ${theme.colors.border}`,
                      color: theme.colors.text,
                      fontSize: '0.85rem',
                      lineHeight: 'var(--leading-relaxed)',
                      fontFamily: theme.fonts?.base || 'var(--font-ui)',
                      borderRadius: 6,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                      <div style={panelLabelStyle}>Notes</div>
                    </div>

                    <div style={{ marginTop: 0 }}>
                      <MarkdownMath text={drawerItem.notes} />
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
  );

  return (
    <main style={{ ...pageContainer, ...themeVars }}>
      <div style={headerStyle} className="bookshelf-chrome">
        <BackHomeLink />
      </div>

      <div style={{ width: '100%', minWidth: 0 }}>
        <div className="bookshelf-hero" style={{ display: 'flex', gap: '1rem', alignItems: 'center', marginBottom: '1.25rem' }}>
          <div style={{ width: 84, height: 84 }}>
            <img src="/assets/intro/bookshelf.png" alt="Recent reads illustration" style={{ width: '100%', height: '100%', borderRadius: 8, objectFit: 'cover' }} />
          </div>
          <div style={{ flex: 1 }}>
            <h1 style={{
              margin: 0,
              color: theme.colors.text,
              fontFamily: 'var(--font-brand)',
              fontSize: 'var(--text-brand)',
              fontWeight: 'var(--weight-bold)',
              lineHeight: 'var(--leading-tight)',
              letterSpacing: '-0.01em',
            }}>Recent Reads</h1>
            <p style={{ marginTop: '0.4rem', marginBottom: 0, color: theme.colors.textSecondary, fontSize: 'var(--text-meta)', lineHeight: 'var(--leading-normal)' }}>Every time I'm not reading, I'm thinking about reading.</p>
          </div>
        </div>

        <div className="bookshelf-stats" aria-label="Recent reads stats">
          <span className="bookshelf-stats__item"><strong>{shelfStats.entries}</strong> entries</span>
          <span className="bookshelf-stats__dot" aria-hidden="true">·</span>
          <span className="bookshelf-stats__item"><strong>{shelfStats.shelves}</strong> categories</span>
        </div>

        <QuoteWidget />

        <div className="bookshelf-controls" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '1rem' }}>

          {/* Category and Medium filters */}
          <div className="bookshelf-filters" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', fontSize: 'var(--text-meta)', width: '100%', minWidth: 0, boxSizing: 'border-box' }}>

            <button
              type="button"
              className={chipClass(allFiltersClear)}
              aria-pressed={allFiltersClear}
              onClick={() => {
                setActiveCategory(null);
                setActiveMedium(null);
                setFavoriteTier(null);
                setActiveTag(null);
                setShowArchives(false);
                setSearch('');
              }}
            >
              All
            </button>
            {FAVORITE_TIERS.map((tier) => {
              const active = favoriteTier === tier;
              const label = `${tier} star${tier === 1 ? "" : "s"}`;
              return (
                <button
                  type="button"
                  key={`fav-${tier}`}
                  className={chipClass(active)}
                  data-tooltip={formatTagCount(label, favoriteCounts[tier] || 0)}
                  onClick={() => {
                    setFavoriteTier((prev) => (prev === tier ? null : tier));
                    setActiveCategory(null);
                    setActiveMedium(null);
                    setActiveTag(null);
                    if (favoriteTier !== tier) {
                      setSortKey('favorites');
                      setSortDirection('desc');
                    } else {
                      setSortKey('dateAdded');
                      setSortDirection('desc');
                    }
                  }}
                  aria-pressed={active}
                  aria-label={`Filter ${tier} star favorites`}
                >
                  {Array.from({ length: tier }, (_, i) => (
                    <FaStar
                      key={i}
                      color={starColor(theme.isDarkMode, active)}
                      size={12}
                    />
                  ))}
                </button>
              );
            })}
            {activeTag && (
              <button
                type="button"
                key={`tag-${activeTag}`}
                className={chipClass(true)}
                aria-pressed="true"
                data-tooltip={formatTagCount(`#${activeTag}`, tagCounts[activeTag] || 0)}
                onClick={() => setActiveTag(null)}
              >
                #{activeTag} ×
              </button>
            )}
            {categoriesExpanded
              ? categories.map(c => renderCategoryChip(c))
              : topCategories.map(c => renderCategoryChip(c))
            }
            {/* Active filters stay visible/clearable while collapsed */}
            {!categoriesExpanded && activeCategory && !topCategories.includes(activeCategory) && (
              renderCategoryChip(activeCategory)
            )}
            {!categoriesExpanded && activeMedium && renderMediumChip(activeMedium)}
            {!categoriesExpanded && showArchives && renderArchivesChip()}
            {!categoriesExpanded && categories.length > 3 && (
              <button
                type="button"
                className="bookshelf-chip bookshelf-chip--ghost"
                aria-expanded={false}
                onClick={() => setCategoriesExpanded(true)}
              >
                more filters
              </button>
            )}
            {categoriesExpanded && (
              <>
                {mediums.map(m => renderMediumChip(m))}
                {renderArchivesChip()}
                <button
                  type="button"
                  className="bookshelf-chip bookshelf-chip--ghost"
                  aria-expanded={true}
                  onClick={() => setCategoriesExpanded(false)}
                >
                  fewer filters
                </button>
              </>
            )}

          </div>

          {/* Search, Filter, and Sort */}
          <div
            className="bookshelf-search-row"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              flexWrap: 'wrap'
            }}
          >
            <label htmlFor="bookshelf-search" style={{ position: 'absolute', width: 1, height: 1, padding: 0, margin: -1, overflow: 'hidden', clip: 'rect(0, 0, 0, 0)', whiteSpace: 'nowrap', border: 0 }}>
              Search reading notes
            </label>
            <input
              id="bookshelf-search"
              className="bookshelf-search"
              placeholder="Search reading notes…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {/* Total entries count */}
        <div className="bookshelf-count" style={{ marginLeft: '0.5rem', marginBottom: '0.2rem', color: theme.colors.textSecondary, fontSize: 'var(--text-caption)' }}>
          {filtered.length} {filtered.length === 1 ? 'entry' : 'entries'}
        </div>

        <div className="bookshelf-table-wrap" style={{ overflowX: 'auto', width: '100%', maxWidth: '100%', minWidth: 0, boxSizing: 'border-box' }}>
          <table style={tableStyle}>
            <thead>
              <tr className="bookshelf-head-row">
                {renderSortHeader('title', 'Title', 'bookshelf-col--title', { width: '50%', maxWidth: '0px' })}
                {renderSortHeader('category', 'Category', 'bookshelf-col--category')}
                {renderSortHeader('medium', 'Medium', 'bookshelf-col--medium')}
                <th scope="col" className="bookshelf-col--tags" style={thStyle}>Tags</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={4}
                    style={{
                      ...tdStyle,
                      padding: '1.25rem 0.85rem',
                      color: theme.colors.textSecondary,
                      textAlign: 'center',
                    }}
                  >
                    no entries match — try clearing search or filters
                    {!showArchives && (
                      <div style={{ marginTop: '0.6rem' }}>
                        archived entries aren&apos;t included{' '}
                        <button
                          type="button"
                          className="bookshelf-chip"
                          style={{ marginLeft: '0.35rem' }}
                          aria-pressed={showArchives}
                          onClick={() => setShowArchives(true)}
                        >
                          show archives
                          <span style={{ color: theme.colors.textSecondary, fontStyle: 'italic', fontWeight: 400 }}>
                            {archiveCount}
                          </span>
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              )}
              {paginatedData.map((row, i) => (
                <tr
                  key={`${row.title}-${i}`}
                  className="bookshelf-row"
                  onClick={(event) => {
                    openEntry(
                      row,
                      event.currentTarget.querySelector('a')
                    );
                  }}
                >
                  <td className="bookshelf-col--title" style={{
                    ...tdStyle,
                    maxWidth: 0,
                    width: '50%'
                  }}>
                    <div className="bookshelf-row__title">
                      <Link
                        href={`/recent-reads/${titleToSlug(row.title)}/`}
                        scroll={false}
                        onClick={(e) => {
                          e.stopPropagation();
                          // The Link performs the navigation; capture
                          // scroll/focus for it and open the drawer
                          // immediately so the slide starts on click.
                          drawerReturnFocusHref =
                            e.currentTarget.getAttribute('href');
                          if (!selectedItem) drawerOpenedAt = Date.now();
                          exitingDrawer = null;
                          captureDrawerNav(
                            'close',
                            `/recent-reads/${titleToSlug(row.title)}/`
                          );
                          setSelectedItem(row);
                        }}
                        style={{
                          all: 'unset',
                          cursor: 'pointer',
                          color: theme.colors.accent,
                          fontWeight: 500,
                          fontSize: 'var(--text-meta)',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                          minWidth: 0,
                          width: '100%'
                        }}
                      >
                        {row.archives && (
                          <span
                            style={{
                              flexShrink: 0,
                              fontSize: 'var(--text-caption)',
                              color: theme.colors.textSecondary,
                              fontStyle: 'italic'
                            }}
                          >
                            (archived)
                          </span>
                        )}

                        <FavoriteStars
                          item={row}
                          size={11}
                          color={theme.isDarkMode ? '#FFD700' : '#000'}
                        />

                        <span
                          className="bookshelf-row__title-text"
                          style={{
                            flex: 1,
                            minWidth: 0
                          }}
                          title={`${row.title}${row.author ? ` | ${row.author}` : ''}`}
                        >
                          {row.title}
                          {row.author && ` | ${row.author}`}
                        </span>

                      </Link>
                      <a
                        href={`/recent-reads/${titleToSlug(row.title)}/`}
                        className="bookshelf-entry-anchor"
                        aria-label={`Copy link to ${row.title}`}
                        onClick={(event) => copyEntryLink(event, row)}
                      >
                        #
                      </a>
                    </div>
                  </td>

                  <td className="bookshelf-col--category" style={{ ...tdStyle, whiteSpace: 'nowrap' }}>
                    <button
                      type="button"
                      className="bookshelf-chip bookshelf-chip--cell bookshelf-chip--cat" 
                      style={categoryChipStyle(row.category, theme.isDarkMode, activeCategory === row.category)}
                      data-tooltip={row.category ? formatTagCount(row.category, categoryCounts[row.category] || 0) : undefined}
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveCategory(prev => prev === row.category ? null : row.category);
                        setActiveTag(null);
                      }}
                    >
                      {row.category}
                    </button>
                  </td>

                  <td className="bookshelf-col--medium" style={{ ...tdStyle, whiteSpace: 'nowrap' }}>
                    <button
                      type="button"
                      className="bookshelf-chip bookshelf-chip--cell"
                      data-tooltip={row.medium ? formatTagCount(row.medium, mediumCounts[row.medium] || 0) : undefined}
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveMedium(prev => prev === row.medium ? null : row.medium);
                        setActiveTag(null);
                      }}
                    >
                      {row.medium}
                    </button>
                  </td>
                  <td className="bookshelf-col--tags" style={tdStyle}>
                    <CollapsibleTags
                      tags={(row.tags || []).slice().sort((a, b) => a.localeCompare(b))}
                      activeTag={activeTag}
                      renderTag={(t) => (
                        <Badge
                          theme={theme}
                          count={tagCounts[t] || 0}
                          active={activeTag === t}
                          onClick={(event) => {
                            event.stopPropagation();
                            handleTagToggle(t);
                          }}
                        >
                          {t}
                        </Badge>
                      )}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination controls */}
        {totalPages > 1 && (
          <div className="bookshelf-pagination" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.5rem', marginTop: '1.5rem', marginBottom: '1rem' }}>
            <button
              type="button"
              className="bookshelf-chip"
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
            >
              ← Previous
            </button>

            <div style={{ display: 'flex', gap: '0.25rem', alignItems: 'center' }}>
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                let pageNum;
                if (totalPages <= 5) {
                  pageNum = i + 1;
                } else if (currentPage <= 3) {
                  pageNum = i + 1;
                } else if (currentPage >= totalPages - 2) {
                  pageNum = totalPages - 4 + i;
                } else {
                  pageNum = currentPage - 2 + i;
                }

                return (
                  <button
                    type="button"
                    key={pageNum}
                    className={chipClass(currentPage === pageNum)}
                    onClick={() => setCurrentPage(pageNum)}
                    style={{ minWidth: '2.5rem', justifyContent: 'center' }}
                  >
                    {pageNum}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              className="bookshelf-chip"
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages}
            >
              Next →
            </button>
          </div>
        )}

        <div className="bookshelf-credits" style={{
          paddingTop: '1rem',
          borderTop: `1px solid ${theme.colors.border}`,
          textAlign: 'center',
          fontSize: 'var(--text-caption)',
          color: theme.colors.textSecondary
        }}>
          Credit to <a href="https://masonjwang.com/bookshelf" target="_blank" rel="noopener noreferrer" style={{ color: theme.colors.textSecondary, textDecoration: 'underline' }}>Mason Wang</a>, whose bookshelf heavily inspired this format and my initial reads.
        </div>
      </div>

      {portalReady ? createPortal(drawer, document.body) : drawer}
    </main>
  );
};

export default BookshelfPage;