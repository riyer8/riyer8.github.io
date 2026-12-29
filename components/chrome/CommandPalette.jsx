"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { useTheme } from "@/components/theme/ThemeContext";
import { useNowCard } from "./NowCard";
import { useChangelog } from "./ChangelogModal";
import { useSeasonalAnimation } from "./SeasonalAnimationContext";
import { EMAIL_ADDRESS } from "../EmailCopy";
import { useSiteToast } from "../SiteToast";
import { SITE } from "@/lib/siteMetadata";
import "./CommandPalette.css";

const CommandPaletteContext = createContext(null);

export const useCommandPalette = () => {
  const value = useContext(CommandPaletteContext);
  if (!value) {
    throw new Error("useCommandPalette must be used within CommandPaletteProvider");
  }
  return value;
};

const PALETTE_ITEMS = [
  { id: "about", label: "about", to: "/ramya", icon: "about", keywords: ["ramya", "bio", "profile", "who"] },
  { id: "reads", label: "recent reads", to: "/recent-reads", icon: "reads", keywords: ["bookshelf", "books", "reading", "research", "essays", "reads", "notes"], },
  { id: "home", label: "home", to: "/", icon: "home", keywords: ["home", "overview", "start", "main"], },
  { id: "now", label: "now: what i'm up to", action: "now", icon: "now", keywords: ["currently", "up to", "status", "doing"] },
  { id: "favorite-places", label: "favorite places", action: "favorite-places", icon: "places", keywords: ["favourite", "favorites", "places", "restaurants", "cafes", "coffee", "map", "spots", "san francisco", "sf"] },
  { id: "changelog", label: "changelog", action: "changelog", icon: "changelog", keywords: ["what's new", "whats new", "updates", "history", "changes"], },
  { id: "github", label: "github", href: SITE.profiles.github, icon: "github", keywords: ["projects", "code", "repos", "builds", "update"], },
  { id: "scholar", label: "google scholar", href: SITE.profiles.scholar, icon: "scholar", keywords: ["scholar", "research", "projects", "quantum", "publications", "papers"] },
  { id: "substack", label: "substack", href: SITE.profiles.substack, icon: "substack", keywords: ["essays", "writing", "updates", "newsletter", "blog"], },
  { id: "linkedin", label: "linkedin", href: SITE.profiles.linkedin, icon: "linkedin", keywords: ["work", "career", "job", "profile"] },
  { id: "twitter", label: "x", href: SITE.profiles.x, icon: "twitter", keywords: ["twitter", "Ramya_iyer1", "social", "handle"] },
  { id: "email", label: "copy email", action: "copy-email", icon: "email", keywords: ["email", "contact", "contacts", "mail", "message", "write", "reach", "address"], },
];

/** Platform-appropriate shortcut label for the palette affordances. */
export const commandPaletteShortcutLabel = () => {
  if (typeof navigator === "undefined") return "⌘K";
  const platform =
    navigator.userAgentData?.platform ||
    navigator.platform ||
    navigator.userAgent ||
    "";
  return /mac|iphone|ipad|ipod/i.test(platform) ? "⌘K" : "Ctrl K";
};

const PaletteIcon = ({ name }) => {
  switch (name) {
    case "about":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="8" r="3.25" stroke="currentColor" strokeWidth="1.8" />
          <path
            d="M5.2 19.2c1.15-3.4 3.4-5.1 6.8-5.1s5.65 1.7 6.8 5.1"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );
    case "reads":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M8 7h8M8 11h6"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );
    case "home":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M4 11.5 12 4l8 7.5V20H4v-8.5z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "now":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="5" fill="currentColor" />
        </svg>
      );
    case "changelog":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M7 4.5h10v16H7z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M9.5 8.5h5M9.5 12h5M9.5 15.5h3"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );
    case "github":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="currentColor"
            d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"
          />
        </svg>
      );
    case "scholar":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="currentColor"
            d="M12 3 1 9l11 6 9-4.91V17h2V9L12 3zm-6 10.18v3.52c0 .72 2.69 2.3 6 2.3s6-1.58 6-2.3v-3.52l-6 3.27-6-3.27z"
          />
        </svg>
      );
    case "substack":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="currentColor"
            d="M3.2 4.2h17.6v3.05H3.2V4.2zm0 6.25h17.6v3.05H3.2v-3.05zm0 6.3h17.6V19.8H3.2v-3.05z"
          />
        </svg>
      );
    case "linkedin":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="currentColor"
            d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"
          />
        </svg>
      );
    case "twitter":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="currentColor"
            d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.725-8.835L1.254 2.25H8.08l4.253 5.622L18.244 2.25zm-1.161 17.52h1.833L7.084 4.126H5.117z"
          />
        </svg>
      );
    case "email":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect
            x="3.5"
            y="5.5"
            width="17"
            height="13"
            rx="1.5"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <path
            d="M4 7l8 6 8-6"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "places":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M12 21s-6.5-5.4-6.5-10.2A6.5 6.5 0 0 1 12 4a6.5 6.5 0 0 1 6.5 6.8C18.5 15.6 12 21 12 21z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="10.5" r="2.25" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      );
    case "theme":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "seasonal":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );
    default:
      return null;
  }
};

// Email is copy-only everywhere — never opens a mail app. Mirrors the
// clipboard + legacy fallback in EmailCopy (which owns the address
// constant); feedback is the bottom SiteToast live region.
const copyEmail = async (showToast) => {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(EMAIL_ADDRESS);
    } else {
      throw new Error("clipboard unavailable");
    }
  } catch {
    const textarea = document.createElement("textarea");
    textarea.value = EMAIL_ADDRESS;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.focus({ preventScroll: true });
    textarea.select();
    textarea.setSelectionRange(0, EMAIL_ADDRESS.length);
    let copied = false;
    try {
      copied = document.execCommand("copy");
    } finally {
      document.body.removeChild(textarea);
    }
    if (!copied) {
      showToast(`copy failed — ${EMAIL_ADDRESS}`);
      return;
    }
  }
  showToast("copied, talk soon!");
};

const runItem = (item, navigate, openNow, openChangelog, toggleSeasonalAnimation, toggleTheme, showToast) => {
  if (item.action === "now") {
    openNow();
    return;
  }
  if (item.action === "favorite-places") {
    // Same route the sidebar uses: NowCard listens for this event and
    // opens straight to the favorite-places tab (internal id "uses").
    window.dispatchEvent(
      new CustomEvent("ramya:open-now", { detail: { tab: "uses" } })
    );
    return;
  }
  if (item.action === "theme") {
    toggleTheme();
    return;
  }
  if (item.action === "copy-email") {
    copyEmail(showToast);
    return;
  }
  if (item.action === "changelog") {
    openChangelog();
    return;
  }
  if (item.action === "seasonal-animation") {
    toggleSeasonalAnimation();
    return;
  }
  if (item.to != null) {
    navigate(item.to);
    return;
  }
  if (item.href) {
    window.open(item.href, "_blank", "noopener");
  }
};

const CommandPalette = () => {
  const { isOpen, close, toggle } = useCommandPalette();
  const { open: openNow } = useNowCard();
  const { open: openChangelog } = useChangelog();
  const { seasonalAnimationEnabled, toggleSeasonalAnimation } =
    useSeasonalAnimation();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useSiteToast();
  const router = useRouter();
  const navigate = useCallback((to) => router.push(to), [router]);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const previouslyFocusedRef = useRef(null);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const listboxId = useId();
  const optionId = (item) => `${listboxId}-${item.id}`;

  // The theme and seasonal items' labels reflect the current state, so
  // the list is rebuilt whenever either flag changes. Seasonal stays
  // last, as before.
  const items = useMemo(
    () => [
      ...PALETTE_ITEMS,
      {
        id: "theme",
        label: theme.isDarkMode ? "switch to light mode" : "switch to dark mode",
        action: "theme",
        icon: "theme",
        keywords: ["theme", "dark", "light", "mode", "appearance", "night", "day", "toggle"],
      },
      {
        id: "seasonal-animation",
        label: seasonalAnimationEnabled
          ? "disable seasonal animation"
          : "enable seasonal animation",
        action: "seasonal-animation",
        icon: "seasonal",
        keywords: [
          "season",
          "seasons",
          "animation",
          "leaves",
          "snow",
          "background",
          "toggle",
        ],
      },
    ],
    [seasonalAnimationEnabled, theme.isDarkMode]
  );

  const matches = useMemo(() => {
    // Token matching: every whitespace-separated token must appear in
    // the label/keywords, so "dark mode", "favorite places" and
    // "contact email" match even when the words are not adjacent or
    // in label order.
    const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) return items;
    return items.filter((item) => {
      const haystack = [item.label, ...(item.keywords || [])]
        .join(" ")
        .toLowerCase();
      return tokens.every((token) => haystack.includes(token));
    });
  }, [query, items]);

  // Filtering can shrink the list under the highlighted index, so clamp
  // for rendering and activation: Enter must target the item that is
  // actually highlighted, never a stale position or matches[0] by default.
  const activeItemIndex =
    matches.length === 0 ? -1 : Math.min(activeIndex, matches.length - 1);
  const activeItem = activeItemIndex >= 0 ? matches[activeItemIndex] : null;

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        toggle();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggle]);

  useEffect(() => {
    if (!isOpen) {
      setQuery("");
      setActiveIndex(0);
      return undefined;
    }
    setActiveIndex(0);
    previouslyFocusedRef.current = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    const previousPaddingRight = document.body.style.paddingRight;
    // Locking scroll removes the scrollbar, which widens the layout and
    // makes the page behind the palette jump/rearrange. Reserve exactly
    // the scrollbar's width as body padding so nothing behind moves.
    const scrollbarWidth =
      window.innerWidth - document.documentElement.clientWidth;
    if (scrollbarWidth > 0) {
      const currentPaddingRight =
        parseFloat(window.getComputedStyle(document.body).paddingRight) || 0;
      document.body.style.paddingRight = `${currentPaddingRight + scrollbarWidth}px`;
    }
    document.body.style.overflow = "hidden";
    const focusTimer = window.setTimeout(
      () => inputRef.current?.focus({ preventScroll: true }),
      0
    );
    // Focus trap: the input is the dialog's only tabbable element (the
    // backdrop is not focusable and options are reached via
    // aria-activedescendant), so Tab/Shift+Tab stay in the input rather
    // than escaping to the page behind. Listening on window also covers
    // focus having been lost to <body> or the background. Escape closes
    // from anywhere while the palette is open.
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      } else if (event.key === "Tab") {
        event.preventDefault();
        inputRef.current?.focus({ preventScroll: true });
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKeyDown, true);
      document.body.style.overflow = previousOverflow;
      document.body.style.paddingRight = previousPaddingRight;
      const previous = previouslyFocusedRef.current;
      if (previous instanceof HTMLElement && previous.isConnected) {
        previous.focus({ preventScroll: true });
      }
    };
  }, [isOpen, close]);

  // Keep the highlighted option visible while arrowing through a list
  // taller than the results pane. block: "nearest" only scrolls the pane
  // when the option is actually out of view, so hover sync does not jump.
  useEffect(() => {
    if (!isOpen || activeItemIndex < 0) return;
    listRef.current?.children[activeItemIndex]?.scrollIntoView({
      block: "nearest",
    });
  }, [isOpen, activeItemIndex, matches]);

  const activate = useCallback(
    (item) => {
      if (!item) return;
      close();
      runItem(item, navigate, openNow, openChangelog, toggleSeasonalAnimation, toggleTheme, showToast);
    },
    [close, navigate, openNow, openChangelog, toggleSeasonalAnimation, toggleTheme, showToast]
  );

  // Keyboard model (combobox + aria-activedescendant): focus never leaves
  // the input. ArrowDown/ArrowUp move the highlight and wrap around at
  // both ends; Home/End jump to the first/last match; Enter activates the
  // highlighted item only. This handler lives on the input, so Enter
  // pressed with focus anywhere else keeps its native behaviour instead
  // of being hijacked to the top match.
  const onInputKeyDown = (event) => {
    if (event.nativeEvent.isComposing) return;
    if (matches.length === 0) {
      if (event.key === "Enter") event.preventDefault();
      return;
    }
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        setActiveIndex((activeItemIndex + 1) % matches.length);
        break;
      case "ArrowUp":
        event.preventDefault();
        setActiveIndex(
          (activeItemIndex - 1 + matches.length) % matches.length
        );
        break;
      case "Home":
        event.preventDefault();
        setActiveIndex(0);
        break;
      case "End":
        event.preventDefault();
        setActiveIndex(matches.length - 1);
        break;
      case "Enter":
        event.preventDefault();
        activate(activeItem);
        break;
      default:
        break;
    }
  };

  if (!isOpen) return null;

  return createPortal(
    <div
      className="command-palette"
      style={{
        "--cp-text": theme.colors.text,
        "--cp-muted": theme.colors.textSecondary,
        "--cp-accent": theme.colors.accent,
        "--cp-accent-text": theme.colors.accentText,
        "--cp-border": theme.colors.border,
        "--cp-surface": theme.colors.cardBackground,
        "--cp-backdrop": theme.isDarkMode
          ? "rgba(0, 0, 0, 0.55)"
          : "rgba(0, 0, 0, 0.28)",
      }}
    >
      {/* Backdrop is click-to-close only: not a button, not tabbable,
          hidden from assistive tech (Escape is the keyboard close). */}
      <div
        className="command-palette__backdrop"
        aria-hidden="true"
        onClick={close}
      />
      <div
        className="command-palette__dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
      >
        <div className="command-palette__input-row">
          <input
            ref={inputRef}
            className="command-palette__input"
            type="text"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={onInputKeyDown}
            placeholder="Jump to…"
            aria-label="Filter commands"
            role="combobox"
            aria-expanded="true"
            aria-controls={listboxId}
            aria-activedescendant={
              activeItem ? optionId(activeItem) : undefined
            }
            aria-autocomplete="list"
            autoComplete="off"
            spellCheck="false"
          />
          <kbd className="command-palette__kbd">{commandPaletteShortcutLabel()}</kbd>
        </div>
        <ul
          ref={listRef}
          id={listboxId}
          className="command-palette__results"
          role="listbox"
          aria-label="Commands"
        >
          {matches.length === 0 ? (
            <li
              className="command-palette__empty"
              role="option"
              aria-selected="false"
              aria-disabled="true"
            >
              No matches
            </li>
          ) : (
            matches.map((item, index) => (
              <li
                key={item.id}
                id={optionId(item)}
                role="option"
                aria-selected={index === activeItemIndex}
                className={`command-palette__item${
                  index === activeItemIndex ? " is-active" : ""
                }`}
                onClick={() => activate(item)}
                onMouseMove={() => setActiveIndex(index)}
              >
                <span className="command-palette__icon" aria-hidden="true">
                  <PaletteIcon name={item.icon} />
                </span>
                <span>{item.label}</span>
                {item.href?.startsWith("http") ? (
                  <span className="command-palette__arrow" aria-hidden="true">
                      ↗
                  </span>
                ) : null}
              </li>
            ))
          )}
        </ul>
      </div>
    </div>,
    document.body
  );
};

export const CommandPaletteProvider = ({ children }) => {
  const [isOpen, setIsOpen] = useState(false);
  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  const toggle = useCallback(() => setIsOpen((value) => !value), []);

  return (
    <CommandPaletteContext.Provider value={{ isOpen, open, close, toggle }}>
      {children}
      <CommandPalette />
    </CommandPaletteContext.Provider>
  );
};
