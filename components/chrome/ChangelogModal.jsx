"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useTheme } from "@/components/theme/ThemeContext";
import { CHANGELOG } from "./changelog";
import "./NowCard.css";
import "./ChangelogModal.css";

const ChangelogContext = createContext(null);

export const useChangelog = () => {
  const value = useContext(ChangelogContext);
  if (!value) {
    throw new Error("useChangelog must be used within ChangelogProvider");
  }
  return value;
};

const MONTHS = {
  jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06",
  jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12",
};

// Valid <time dateTime> value for an entry: ISO dates pass through,
// "nov 2026" becomes "2026-11", anything else gets no dateTime at
// all rather than an invalid one. Display text is unchanged.
const dateTimeValue = (value) => {
  const text = String(value).trim().toLowerCase();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  const monthYear = text.match(/^([a-z]{3})\s+(\d{4})$/);
  if (monthYear && MONTHS[monthYear[1]]) {
    return `${monthYear[2]}-${MONTHS[monthYear[1]]}`;
  }
  return undefined;
};

const formatDate = (value) => {
  const iso = String(value).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!iso) return value;
  const date = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

const ChangelogModal = () => {
  const { isOpen, close } = useChangelog();
  const { theme } = useTheme();
  const closeRef = useRef(null);
  const dialogRef = useRef(null);
  const previouslyFocusedRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    if (!isOpen) return undefined;
    previouslyFocusedRef.current = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    const previousPaddingRight = document.body.style.paddingRight;
    // Same scrollbar compensation as the command palette: reserve the
    // scrollbar's width as body padding before locking scroll, so the
    // page behind does not jump wider when the scrollbar disappears.
    const scrollbarWidth =
      window.innerWidth - document.documentElement.clientWidth;
    if (scrollbarWidth > 0) {
      const currentPaddingRight =
        parseFloat(window.getComputedStyle(document.body).paddingRight) || 0;
      document.body.style.paddingRight = `${currentPaddingRight + scrollbarWidth}px`;
    }
    document.body.style.overflow = "hidden";
    const focusTimer = window.setTimeout(
      () => closeRef.current?.focus({ preventScroll: true }),
      0
    );
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== "Tab") return;
      // Focus trap: cycle Tab/Shift+Tab among the dialog's tabbable
      // elements (close button and the scrollable entries pane), and
      // pull focus back in if it somehow landed outside. The backdrop
      // is not focusable. aria-modal="true" covers the SR side; the
      // background is not made inert because palette -> changelog
      // handoff ordering could clear another modal's inert state.
      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusable = Array.from(
        dialog.querySelectorAll(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        )
      ).filter(
        (element) => !element.disabled && element.getClientRects().length > 0
      );
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !dialog.contains(active))) {
        event.preventDefault();
        last.focus({ preventScroll: true });
      } else if (
        !event.shiftKey &&
        (active === last || !dialog.contains(active))
      ) {
        event.preventDefault();
        first.focus({ preventScroll: true });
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

  if (!isOpen) return null;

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
  };

  return createPortal(
    <div className="now-card" style={themeVars}>
      {/* Backdrop is click-to-close only: not tabbable, hidden from
          assistive tech (Escape / close button are the keyboard close). */}
      <div
        className="now-card__backdrop"
        aria-hidden="true"
        onClick={close}
      />
      <div
        ref={dialogRef}
        className="now-card__dialog" 
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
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
        <h2 id={titleId} className="changelog-modal__title">
          changelog
        </h2>
        {/* Focusable so keyboard users can scroll the entries; the trap
            cycles between this pane and the close button. */}
        <div
          className="now-card__pane changelog-modal__pane"
          tabIndex={0}
          role="region"
          aria-label="Changelog entries"
        >
          <ol className="changelog-modal__list">
            {CHANGELOG.map((entry) => (
              <li key={`${entry.date}-${entry.text}`} className="changelog-modal__row">
                <time className="changelog-modal__date" dateTime={dateTimeValue(entry.date)}>
                  {formatDate(entry.date)}
                </time>
                <span className="changelog-modal__text">{entry.text}</span>
              </li>
            ))}
          </ol>
        </div>
        <div className="now-card__footer" />
      </div>
    </div>,
    document.body
  );
};

export const ChangelogProvider = ({ children }) => {
  const [isOpen, setIsOpen] = useState(false);
  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);

  return (
    <ChangelogContext.Provider value={{ isOpen, open, close }}>
      {children}
      <ChangelogModal />
    </ChangelogContext.Provider>
  );
};
