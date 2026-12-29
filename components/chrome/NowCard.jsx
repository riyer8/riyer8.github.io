"use client";

import {
  createContext,
  Fragment,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useTheme } from "@/components/theme/ThemeContext";
import { NOW_GROUPS, NOW_UPDATED } from "./nowData";
import PLACES_DATA from "./favoritePlaces.js";
import "./NowCard.css";

const NowCardContext = createContext(null);

export const useNowCard = () => {
  const value = useContext(NowCardContext);
  if (!value) {
    throw new Error("useNowCard must be used within NowCardProvider");
  }
  return value;
};

// The id is internal — the pane below renders UsesPane only when
// tab === "uses" — so keep the id as "uses" and put the display text
// in label. Renaming the id without updating the pane check leaves the
// pane empty (that's why the renamed tab showed nothing).
const TABS = [
  { id: "now", label: "now" },
  { id: "uses", label: "favorite places" },
];

const LiveDot = () => <span className="now-card__dot" aria-hidden="true" />;

// Now tab — "Shorter Dialog" prototype (№06 in
// now-tab-margin-labels-normal-sizes; Ramya called it the 5th
// option), implemented Dec 10, 2026 in the site theme. Grouped
// tiny-emoji fragments with Inter margin labels; the dialog gets
// a shorter min-height floor
// (55% of the Favorite Places height — see NowCard.css) and grows
// past it when a note opens. Type matches the homepage Inter
// scale; opened notes match the site's note dialogs. One note
// box per group sits under that group's stream; at most one note
// is open in the whole dialog, clicking the open fragment closes
// it, and the updated line follows the last group, unpinned.
// Data in nowData.js (NOW_GROUPS); the notes are Ramya's to type
// — placeholders until she does (the artifact's "example" tags
// are not shipped).
const NowPane = () => {
  const [openText, setOpenText] = useState(null);
  // Last fragment shown in each group's note box, kept after close
  // so the collapse animation still has content to shrink.
  const [shown, setShown] = useState({});
  const noteIdBase = useId();
  const toggle = (group, fragment) => {
    if (openText === fragment.text) {
      setOpenText(null);
    } else {
      setShown((prev) => ({ ...prev, [group.label]: fragment }));
      setOpenText(fragment.text);
    }
  };
  return (
    <div className="now-card__now-pane">
      <p className="now-card__hint">tap for a note</p>
      {NOW_GROUPS.map((group, groupIndex) => {
        const shownFragment = shown[group.label];
        const noteOpen =
          Boolean(shownFragment) && openText === shownFragment.text;
        const noteId = `${noteIdBase}-note-${groupIndex}`;
        return (
          <section
            className="now-card__group-row"
            key={group.label}
            aria-label={group.label}
          >
            <div className="now-card__group-label">{group.label}</div>
            <div className="now-card__fragments">
              {group.fragments.map((fragment, index) => {
                const isOpen = openText === fragment.text;
                const hasNote = Boolean(fragment.note);
                const label = (
                  <>
                    {fragment.text}
                    {fragment.emoji ? (
                      <>
                        {" "}
                        <span
                          className="now-card__fragment-emoji"
                          aria-hidden="true"
                        >
                          {fragment.emoji}
                        </span>
                      </>
                    ) : null}
                  </>
                );
                return (
                  <Fragment key={fragment.text}>
                    {index > 0 ? (
                      <span
                        className="now-card__fragment-sep"
                        aria-hidden="true"
                      >
                        ✳
                      </span>
                    ) : null}
                    {hasNote ? (
                      <button
                        type="button"
                        className="now-card__fragment"
                        aria-expanded={isOpen}
                        aria-controls={noteId}
                        onClick={() => toggle(group, fragment)}
                      >
                        {label}
                      </button>
                    ) : (
                      <span className="now-card__fragment-plain">
                        {label}
                      </span>
                    )}
                  </Fragment>
                );
              })}
            </div>
            <div
              className={`now-card__note-wrap${noteOpen ? " is-open" : ""}`}
              id={noteId}
              aria-hidden={!noteOpen}
            >
              {shownFragment ? (
                <div className="now-card__note-clip">
                  <div className="now-card__fragment-note">
                    <span className="now-card__note-for">
                      {shownFragment.text}
                    </span>
                    <p className="now-card__note-text">
                      {shownFragment.note}
                    </p>
                  </div>
                </div>
              ) : null}
            </div>
          </section>
        );
      })}
      <p className="now-card__updated">{NOW_UPDATED}</p>
    </div>
  );
};

// Favorite places — prototype №10 combo: mood-tagged trading cards.
// Data lives in favoritePlaces.js (photos in public/places/): the
// front is the photo (coast stamp at its top-right corner) with a
// small centred strip below holding the name and mood pills, plus a
// flip icon at the bottom-right corner;
// tapping flips to the back, polaroid-style: name, area, quoted
// note, one "best:" line, centred map link and a flip icon at the
// bottom-right corner. Three cards per row in a 640px dialog.
// The "mood:" filter above the grid lights up the cards whose moods match.
const PLACES = PLACES_DATA.places;

const PlaceCard = ({ place, dimmed }) => {
  const [flipped, setFlipped] = useState(false);
  const [imgOk, setImgOk] = useState(true);
  const photoSrc = place.photo ? `/places/${place.photo}` : null;
  const bestBits = [place.bestFor, place.bestTime].filter(Boolean);
  const flip = () => setFlipped((value) => !value);

  // The flip control is a real <button> overlaid outside the
  // rotating card, so the map link on the back is never nested inside
  // another interactive element. Clicking/tapping the card itself
  // still flips it for pointer users; keyboard and screen-reader
  // users use the flip button, which keeps focus across the flip.
  // The hidden face is inert + aria-hidden (and its link drops out
  // of the tab order) so it is neither tabbable nor read out early.
  // A mood-dimmed card is likewise inert as a whole, with the flip
  // button disabled and no card click, so it cannot be flipped or
  // tabbed to until the filter matches it again.
  return (
    <div
      className={`now-card__place${dimmed ? " is-dimmed" : ""}`}
      aria-hidden={dimmed || undefined}
      ref={(node) => {
        if (node) node.inert = dimmed;
      }}
    >
      <button
        type="button"
        className="now-card__place-flip"
        aria-pressed={flipped}
        aria-label={`${place.name}, ${place.area}. ${
          flipped ? "Show photo" : "Show details"
        }`}
        disabled={dimmed}
        onClick={flip}
      >
        <span className="now-card__place-flip-icon" aria-hidden="true">
          ↻
        </span>
      </button>
      <div
        className={`now-card__place-inner${flipped ? " is-flipped" : ""}`}
        aria-disabled={dimmed || undefined}
        onClick={dimmed ? undefined : flip}
      >
        <div
          className="now-card__place-face now-card__place-front"
          aria-hidden={flipped}
          ref={(node) => {
            if (node) node.inert = flipped;
          }}
        >
          {place.coast ? (
            <span className="now-card__place-stamp" aria-hidden="true">
              {place.coast}
            </span>
          ) : null}
          {photoSrc && imgOk ? (
            <img
              className="now-card__place-photo"
              src={photoSrc}
              alt=""
              width={372}
              height={316}
              loading="lazy"
              decoding="async"
              onError={() => setImgOk(false)}
            />
          ) : (
            <div className="now-card__place-photo-fallback" aria-hidden="true">
              {place.name.charAt(0)}
            </div>
          )}
          <div className="now-card__place-body">
            <div className="now-card__place-name">{place.name}</div>
            {place.area ? (
              <div className="now-card__place-area">{place.area}</div>
            ) : null}
            {(place.moods || []).length > 0 ? (
              <div className="now-card__place-moods">
                {place.moods.map((mood) => (
                  <span key={mood} className="now-card__mood-pill">
                    {mood}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        </div>
        <div
          className="now-card__place-face now-card__place-back"
          aria-hidden={!flipped}
          ref={(node) => {
            if (node) node.inert = !flipped;
          }}
        >
          {place.coast ? (
            <span className="now-card__place-stamp" aria-hidden="true">
              {place.coast}
            </span>
          ) : null}
          <div className="now-card__place-back-name">{place.name}</div>
          <div className="now-card__place-back-area">
            {place.label} · {place.area}
          </div>
          {place.note ? (
            <p className="now-card__place-note">“{place.note}”</p>
          ) : null}
          {bestBits.length > 0 ? (
            <>
              <div className="now-card__place-back-divider" aria-hidden="true">✳</div>
              <div className="now-card__place-best-line">
                best: {bestBits.join(" · ")}
              </div>
            </>
          ) : null}
          {place.href ? (
            <a
              href={place.href}
              className="now-card__map-btn"
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open ${place.name} in Google Maps`}
              tabIndex={flipped && !dimmed ? 0 : -1}
              onClick={(event) => event.stopPropagation()}
            >
              <span className="now-card__map-emoji" aria-hidden="true">📍</span> map
            </a>
          ) : null}
        </div>
      </div>
    </div>
  );
};

const UsesPane = () => {
  const [mood, setMood] = useState(null);
  const moods = Array.from(
    new Set(PLACES.flatMap((place) => place.moods || [])),
  );
  return (
    <div className="now-card__places">
      <div className="now-card__mood-filter">
        <span className="now-card__mood-filter-label">mood:</span>
        {moods.map((item) => (
          <button
            key={item}
            type="button"
            className={`now-card__mood-chip${mood === item ? " is-active" : ""}`}
            aria-pressed={mood === item}
            onClick={() => setMood(mood === item ? null : item)}
          >
            {item}
          </button>
        ))}
        <span className="now-card__hint now-card__hint--places">
          tap to flip
        </span>
      </div>
      <div className="now-card__place-grid">
        {PLACES.map((place) => (
          <PlaceCard
            key={place.id}
            place={place}
            dimmed={mood !== null && !(place.moods || []).includes(mood)}
          />
        ))}
      </div>
    </div>
  );
};

const NowCard = () => {
  const { isOpen, open, close } = useNowCard();
  const { theme } = useTheme();
  const chipRef = useRef(null);
  const closeRef = useRef(null);
  const rootRef = useRef(null);
  const dialogRef = useRef(null);
  const tabRefs = useRef({});
  const [tab, setTab] = useState("now");
  const tabListId = useId();

  useEffect(() => {
    const onOpenNow = (event) => {
      const requested = event?.detail?.tab;
      setTab(requested === "uses" || requested === "now" ? requested : "now");
      open();
    };
    window.addEventListener("ramya:open-now", onOpenNow);
    return () => window.removeEventListener("ramya:open-now", onOpenNow);
  }, [open]);

  useEffect(() => {
    if (!isOpen) {
      setTab("now");
      return undefined;
    }
    // Remember the opener so focus returns there on close (the chip
    // for a direct click; whatever had focus when opened another
    // way). Fall back to the chip if that element is gone, is the
    // body, or lives inside the dialog itself.
    const previouslyFocused = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    const previousPaddingRight = document.body.style.paddingRight;
    // Locking scroll removes the scrollbar, which widens the layout
    // and makes the page behind the dialog jump. Reserve exactly the
    // scrollbar's width as body padding first (same compensation as
    // the command palette), then lock; restore both on close.
    const scrollbarWidth =
      window.innerWidth - document.documentElement.clientWidth;
    if (scrollbarWidth > 0) {
      const currentPaddingRight =
        parseFloat(window.getComputedStyle(document.body).paddingRight) || 0;
      document.body.style.paddingRight = `${currentPaddingRight + scrollbarWidth}px`;
    }
    document.body.style.overflow = "hidden";
    // Make everything outside the portal inert while the modal is
    // open, so keyboard/screen-reader/pointer users cannot reach
    // the page behind it. Previous inert/aria-hidden values are
    // restored on close (another overlay may have set them). The
    // Tab trap on the dialog root covers browsers without inert.
    const background = Array.from(document.body.children)
      .filter(
        (node) =>
          node !== rootRef.current &&
          node.tagName !== "SCRIPT" &&
          node.tagName !== "STYLE",
      )
      .map((node) => ({
        node,
        inert: node.inert,
        ariaHidden: node.getAttribute("aria-hidden"),
      }));
    // Move focus into the dialog before hiding the background, so
    // focus never sits inside an aria-hidden subtree.
    closeRef.current?.focus({ preventScroll: true });
    background.forEach(({ node }) => {
      node.inert = true;
      node.setAttribute("aria-hidden", "true");
    });
    const onKeyDown = (event) => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        event.preventDefault();
        close();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      background.forEach(({ node, inert, ariaHidden }) => {
        node.inert = inert;
        if (ariaHidden === null) {
          node.removeAttribute("aria-hidden");
        } else {
          node.setAttribute("aria-hidden", ariaHidden);
        }
      });
      document.body.style.overflow = previousOverflow;
      document.body.style.paddingRight = previousPaddingRight;
      const restoreTarget =
        previouslyFocused instanceof HTMLElement &&
        previouslyFocused !== document.body &&
        previouslyFocused.isConnected &&
        !rootRef.current?.contains(previouslyFocused)
          ? previouslyFocused
          : chipRef.current;
      restoreTarget?.focus({ preventScroll: true });
    };
  }, [isOpen, close]);

  // Keep Tab inside the dialog (wrapping at both ends), including
  // when focus somehow lands on the backdrop or outside the dialog.
  const onDialogKeyDown = (event) => {
    if (event.key !== "Tab" || !dialogRef.current) return;
    const focusable = Array.from(
      dialogRef.current.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ).filter(
      (node) =>
        node.tabIndex >= 0 &&
        !node.closest('[aria-hidden="true"]') &&
        node.getClientRects().length > 0,
    );
    if (focusable.length === 0) {
      event.preventDefault();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || !dialogRef.current.contains(active))) {
      event.preventDefault();
      last.focus({ preventScroll: true });
    } else if (!event.shiftKey && (active === last || !dialogRef.current.contains(active))) {
      event.preventDefault();
      first.focus({ preventScroll: true });
    }
  };

  const selectTab = (id) => {
    setTab(id);
    window.setTimeout(
      () => tabRefs.current[id]?.focus({ preventScroll: true }),
      0
    );
  };

  const onTabListKeyDown = (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const index = TABS.findIndex((item) => item.id === tab);
    const delta = event.key === "ArrowRight" ? 1 : -1;
    const next = TABS[(index + delta + TABS.length) % TABS.length];
    selectTab(next.id);
  };

  const themeVars = {
    "--now-text": theme.colors.text,
    "--now-muted": theme.colors.textSecondary,
    "--now-accent": theme.colors.accent,
    "--now-border": theme.colors.border,
    "--now-surface": theme.colors.cardBackground,
    "--now-backdrop": theme.isDarkMode
      ? "rgba(0, 0, 0, 0.55)"
      : "rgba(0, 0, 0, 0.28)",
    "--now-shadow": theme.isDarkMode
      ? "0 8px 28px rgba(0, 0, 0, 0.35)"
      : "0 8px 24px rgba(0, 0, 0, 0.12)",
    // "map ↗" pill: pale teal fill in light mode, a dark teal tint in
    // dark mode — the hardcoded pale fill glared on the dark card.
    "--now-pill-bg": theme.isDarkMode
      ? "rgba(78, 205, 196, 0.14)"
      : "#EFFCFA",
    "--now-pill-text": theme.isDarkMode ? "#4ECDC4" : "#0F766E",
    "--now-pill-hover": theme.isDarkMode
      ? "rgba(78, 205, 196, 0.22)"
      : "#DFF7F3",
    // Polaroid back: near-white paper in light mode (no yellow cast),
    // warm dark brown in dark mode — the flipped card reads as the
    // back of the photo.
    "--now-paper": theme.isDarkMode ? "#241D18" : "#F5F5F3",
    // Place-card faces: a pale border so the cards don't melt into the
    // dialog behind them (the theme border is a faint teal that reads
    // as nothing on the paper back).
    "--now-card-border": theme.isDarkMode
      ? "rgba(255, 255, 255, 0.16)"
      : "#E4E1D8",
  };

  return (
    <>
      <button
        ref={chipRef}
        type="button"
        className="now-card__chip"
        style={themeVars}
        onClick={open}
        aria-haspopup="dialog"
        aria-label="Open now card"
        aria-expanded={isOpen}
      >
        <LiveDot />
        now
      </button>
      {isOpen
        ? createPortal(
          <div
            className="now-card"
            style={themeVars}
            ref={rootRef}
            onKeyDown={onDialogKeyDown}
          >
            {/* Pointer-only dismiss layer: out of the tab order and
                hidden from AT — the labelled Close button (and
                Escape) is the accessible way out. */}
            <button
              type="button"
              className="now-card__backdrop"
              aria-hidden="true"
              tabIndex={-1}
              onClick={close}
            />
            <div
              ref={dialogRef}
              className={`now-card__dialog${
                tab === "now" ? " now-card__dialog--short" : ""
              }`}
              role="dialog"
              aria-modal="true"
              aria-label="Now and favorite places"
            >
              <button
                ref={closeRef}
                type="button"
                className="now-card__close"
                onClick={close}
                aria-label="Close"
              >
                ×
              </button>
              <div
                className="now-card__tabs"
                role="tablist"
                aria-label="Now card sections"
                id={tabListId}
                onKeyDown={onTabListKeyDown}
              >
                {TABS.map((item) => (
                  <button
                    key={item.id}
                    ref={(node) => {
                      tabRefs.current[item.id] = node;
                    }}
                    type="button"
                    role="tab"
                    id={`${tabListId}-${item.id}`}
                    aria-selected={tab === item.id}
                    aria-controls={`${tabListId}-panel`}
                    className={`now-card__tab${tab === item.id ? " is-active" : ""}`}
                    onClick={() => setTab(item.id)}
                    tabIndex={tab === item.id ? 0 : -1}
                  >
                    {item.id === "now" ? <LiveDot /> : null}
                    {item.label}
                  </button>
                ))}
              </div>
              <div
                className="now-card__pane"
                role="tabpanel"
                id={`${tabListId}-panel`}
                aria-labelledby={`${tabListId}-${tab}`}
                key={tab}
              >
                {tab === "now" ? (
                  <NowPane />
                ) : null}
                {tab === "uses" ? (
                  <UsesPane onNavigate={close} />
                ) : null}
              </div>
              {/* The shorter-dialog Now tab has no footer block;
                  the spacer stays for Favorite Places only. */}
              {tab === "uses" ? <div className="now-card__footer" /> : null}
            </div>
          </div>,
          document.body
        )
        : null}
    </>
  );
};

export const NowCardProvider = ({ children }) => {
  const [isOpen, setIsOpen] = useState(false);
  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);

  return (
    <NowCardContext.Provider value={{ isOpen, open, close }}>
      {children}
      <NowCard />
    </NowCardContext.Provider>
  );
};
