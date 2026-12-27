import { useMemo, useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useTheme } from '../../components/ThemeContext/ThemeContext';
import BackHomeLink from '../../components/Navigation/BackHomeLink';
import bookshelfPhoto from '../../assets/intro/bookshelf.png';
import MarkdownMath from '../../components/MarkdownMath/MarkdownMath';
import { FaStar } from 'react-icons/fa';
import { Link, useParams, useNavigate } from 'react-router';
import bookshelfData from './data/bookshelfData.js';
import Badge from './components/Badge';
import CollapsibleTags from './components/CollapsibleTags';
import FavoriteStars from './components/FavoriteStars';
import QuoteWidget from './components/QuoteWidget/QuoteWidget';
import { getFavoriteTier, titleToSlug } from './bookshelfUtils';
import { countByKey, countFavoriteTiers, countTags, formatTagCount } from './tagCounts';
import { categoryChipStyle } from './categoryColors';
import {
  buildBookshelfPageSchema,
  itemDescription,
  itemImage,
} from './bookshelfSchema';
import './BookshelfPage.css';
import {
  formatPageTitle,
  usePageMetadata,
} from '../../seo/pageMetadata';
import { useSiteToast } from '../../components/SiteToast/SiteToast';

const DRAWER_EASE = [0.22, 1, 0.36, 1];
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

const BookshelfPage = () => {
  const { theme } = useTheme();
  const prefersReducedMotion = useReducedMotion();
  const { showToast } = useSiteToast();

  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState(null);
  const [activeMedium, setActiveMedium] = useState(null);
  const [sortKey, setSortKey] = useState('dateAdded');
  const [sortDirection, setSortDirection] = useState('desc');
  const [favoriteTier, setFavoriteTier] = useState(null); // 1 | 2 | 3 | null
  const [activeTag, setActiveTag] = useState(null);
  const [showArchives, setShowArchives] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 50;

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

  const { slug } = useParams();
  const navigate = useNavigate();
  const routeItem = useMemo(() => {
    if (!slug) return null;
    const decodedSlug = decodeURIComponent(slug);
    return bookshelfData.find(r => titleToSlug(r.title) === decodedSlug) || null;
  }, [slug]);
  const [selectedItem, setSelectedItem] = useState(routeItem);
  const closeButtonRef = useRef(null);

  useEffect(() => {
    if (routeItem) {
      setSelectedItem(routeItem);
    } else if (!slug) {
      setSelectedItem(null);
    }
  }, [routeItem, slug]);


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

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [search, activeCategory, activeMedium, sortKey, sortDirection, favoriteTier, activeTag, showArchives]);

  // The favorites sort only applies while a favorite tier is active.
  // Clearing the tier from any other control (All, a category/medium/tag
  // chip) should restore the default date order instead of leaving the
  // list sorted favorites-first. useLayoutEffect (not useEffect) so the
  // reset happens before paint — otherwise the list flashes the
  // favorites-first order for a frame before settling on date order.
  useLayoutEffect(() => {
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

  const [categoriesExpanded, setCategoriesExpanded] = useState(false);

  const metadataItem = routeItem || selectedItem;
  const pageTitle = metadataItem?.title
    ? formatPageTitle(metadataItem.title, "Recent Reads")
    : formatPageTitle("Recent Reads");
  const pagePath = metadataItem
    ? `/recent-reads/${titleToSlug(metadataItem.title)}`
    : "/recent-reads";
  const pageSchema = useMemo(
    () => buildBookshelfPageSchema(metadataItem),
    [metadataItem]
  );
  usePageMetadata({
    title: pageTitle,
    description: itemDescription(metadataItem),
    pathname: pagePath,
    type: metadataItem ? "article" : "website",
    // Per-entry image when the entry has one; undefined keeps the
    // site-wide social image default in usePageMetadata.
    image: itemImage(metadataItem) || undefined,
    schema: pageSchema,
  });

  const closeDetail = useCallback(() => {
    setSelectedItem(null);
    navigate('/recent-reads');
  }, [navigate]);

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
    navigate(`/recent-reads/${titleToSlug(next.title)}`);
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
        navigate(path);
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
    closeButtonRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [closeDetail, selectedItem, stepSelectedEntry]);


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

  const drawerTransitions = prefersReducedMotion
    ? { backdrop: { duration: 0 }, panel: { duration: 0 } }
    : {
      backdrop: { duration: 0.28, ease: DRAWER_EASE },
      panel: { duration: 0.38, ease: DRAWER_EASE },
    };

  return (
    <main style={{ ...pageContainer, ...themeVars }}>
      <div style={headerStyle} className="bookshelf-chrome">
        <BackHomeLink />
      </div>

      <div style={{ width: '100%', minWidth: 0 }}>
        <div className="bookshelf-hero" style={{ display: 'flex', gap: '1rem', alignItems: 'center', marginBottom: '1.25rem' }}>
          <div style={{ width: 84, height: 84 }}>
            <img src={bookshelfPhoto} alt="Recent reads illustration" style={{ width: '100%', height: '100%', borderRadius: 8, objectFit: 'cover' }} />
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
                  onClick={() => {
                    setSelectedItem(row);
                    navigate(`/recent-reads/${titleToSlug(row.title)}`);
                  }}
                >
                  <td className="bookshelf-col--title" style={{
                    ...tdStyle,
                    maxWidth: 0,
                    width: '50%'
                  }}>
                    <div className="bookshelf-row__title">
                      <Link
                        to={`/recent-reads/${titleToSlug(row.title)}`}
                        onClick={(e) => e.stopPropagation()}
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

      {createPortal(
        <AnimatePresence>
          {selectedItem ? (
            <motion.button
              key="bookshelf-backdrop"
              type="button"
              className="bookshelf-drawer-backdrop"
              aria-label="Close reading note"
              onClick={closeDetail}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={drawerTransitions.backdrop}
            />
          ) : null}
          {selectedItem ? (
            <motion.div
              key="bookshelf-drawer"
              role="dialog"
              aria-modal="true"
              aria-labelledby="reading-note-title"
              className="bookshelf-drawer"
              style={themeVars}
              initial={prefersReducedMotion ? false : { x: '100%' }}
              animate={{ x: 0 }}
              exit={prefersReducedMotion ? undefined : { x: '100%' }}
              transition={drawerTransitions.panel}
              onClick={(event) => event.stopPropagation()}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem' }}>
                  <div className="bookshelf-detail__heading">
                    <div className="bookshelf-detail__title-row">
                      <h2 id="reading-note-title" className="bookshelf-detail__title" style={{ color: theme.colors.text }}>{selectedItem.title}</h2>
                      <a
                        href={`/recent-reads/${titleToSlug(selectedItem.title)}/`}
                        className="bookshelf-entry-anchor"
                        aria-label={`Copy link to ${selectedItem.title}`}
                        onClick={(event) => copyEntryLink(event, selectedItem)}
                      >
                        #
                      </a>
                    </div>
                    {selectedItem.author ? (
                      <div className="bookshelf-detail__author" style={{ color: theme.colors.textSecondary }}>
                        by {selectedItem.author}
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
                    {selectedItem.url ? (
                      <a
                        href={selectedItem.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open the original source for ${selectedItem.title}`}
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
                  {selectedItem.archives ? (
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
                  {selectedItem.category ? (
                    <span
                      className="bookshelf-chip bookshelf-chip--cell bookshelf-chip--cat bookshelf-chip--static"
                      style={categoryChipStyle(selectedItem.category, theme.isDarkMode, false)}
                    >
                      {selectedItem.category}
                    </span>
                  ) : null}
                  {selectedItem.medium ? (
                    <span className="bookshelf-chip bookshelf-chip--cell bookshelf-chip--static">
                      {selectedItem.medium}
                    </span>
                  ) : null}
                  <FavoriteStars
                    item={selectedItem}
                    size={12}
                    color={theme.isDarkMode ? '#FFD700' : '#000'}
                  />
                </div>

                <div className="bookshelf-detail__metadata" style={{ color: theme.colors.textSecondary }}>
                  {(selectedItem.tags || []).length ? (
                    <CollapsibleTags
                      key={selectedItem.title}
                      className="bookshelf-detail__tags"
                      tags={selectedItem.tags}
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
                  {selectedItem.dateAdded ? (
                    <time className="bookshelf-detail__date" dateTime={selectedItem.dateAdded}>
                      {formatEntryDate(selectedItem.dateAdded)}
                    </time>
                  ) : null}
                </div>

                {selectedItem.tldr && (
                  <div>
                    <div style={panelLabelStyle}>TL;DR</div>
                    <div style={panelTextStyle}>{selectedItem.tldr}</div>
                  </div>
                )}

                {selectedItem.thoughts && (
                  <div>
                    <div style={panelLabelStyle}>Thoughts</div>
                    <div style={panelTextStyle}>{selectedItem.thoughts}</div>
                  </div>
                )}

                {selectedItem.notes && (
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
                      <MarkdownMath text={selectedItem.notes} />
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>,
        document.body
      )}
    </main>
  );
};

export default BookshelfPage;