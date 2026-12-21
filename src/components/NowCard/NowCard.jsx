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
import { useTheme } from "../ThemeContext/ThemeContext";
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
                <div className="now-card__fragment-note">
                  <span className="now-card__note-for">
                    {shownFragment.text}
                  </span>
                  <p className="now-card__note-text">
                    {shownFragment.note}
                  </p>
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
// The "I'm feeling…"
// filter above the grid lights up the cards whose moods match.
const PLACES = PLACES_DATA.places;

const PlaceCard = ({ place, dimmed }) => {
  const [flipped, setFlipped] = useState(false);
  const [imgOk, setImgOk] = useState(true);
  const photoSrc = place.photo ? `/places/${place.photo}` : null;
  const bestBits = [place.bestFor, place.bestTime].filter(Boolean);
  const flip = () => setFlipped((value) => !value);

  return (
    <div className={`now-card__place${dimmed ? " is-dimmed" : ""}`}>
      <div
        className={`now-card__place-inner${flipped ? " is-flipped" : ""}`}
        role="button"
        tabIndex={0}
        aria-label={`${place.name}, ${place.area}. Activate to flip the card.`}
        onClick={flip}
        onKeyDown={(event) => {
          // Don't flip when the keypress is on the map link inside.
          if (event.target !== event.currentTarget) return;
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            flip();
          }
        }}
      >
        <div className="now-card__place-face now-card__place-front">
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
              onError={() => setImgOk(false)}
            />
          ) : (
            <div className="now-card__place-photo-fallback" aria-hidden="true">
              {place.name.charAt(0)}
            </div>
          )}
          <div className="now-card__place-body">
            <div className="now-card__place-name">{place.name}</div>
            {(place.moods || []).length > 0 ? (
              <div className="now-card__place-moods">
                {place.moods.map((mood) => (
                  <span key={mood} className="now-card__mood-pill">
                    {mood}
                  </span>
                ))}
              </div>
            ) : null}
            <div className="now-card__place-front-foot">
              <span className="now-card__place-flip-icon" aria-hidden="true">
                ↻
              </span>
            </div>
          </div>
        </div>
        <div className="now-card__place-face now-card__place-back">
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
          <div className="now-card__place-back-divider" aria-hidden="true">✳</div>
          {bestBits.length > 0 ? (
            <div className="now-card__place-best-line">
              best: {bestBits.join(" · ")}
            </div>
          ) : null}
          {place.href ? (
            <a
              href={place.href}
              className="now-card__map-btn"
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open ${place.name} in Google Maps`}
              onClick={(event) => event.stopPropagation()}
            >
              <span className="now-card__map-emoji" aria-hidden="true">📍</span> map
            </a>
          ) : null}
          <span className="now-card__place-flip-icon" aria-hidden="true">
            ↻
          </span>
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
        <span className="now-card__mood-filter-label">I&rsquo;m feeling…</span>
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
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusTimer = window.setTimeout(() => closeRef.current?.focus(), 0);
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      chipRef.current?.focus();
    };
  }, [isOpen, close]);

  const selectTab = (id) => {
    setTab(id);
    window.setTimeout(() => tabRefs.current[id]?.focus(), 0);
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
          <div className="now-card" style={themeVars}>
            <button
              type="button"
              className="now-card__backdrop"
              aria-label="Close now card"
              onClick={close}
            />
            <div
              className={`now-card__dialog${
                tab === "now" ? " now-card__dialog--short" : ""
              }`}
              role="dialog"
              aria-modal="true"
              aria-label="About Ramya"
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
