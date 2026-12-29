"use client";

import { useCallback, useEffect, useRef } from "react";
import { useTheme } from "@/components/theme/ThemeContext";
import SidebarContent from "./SidebarContent";
import "./MobileSidebar.css";

const MobileSidebar = ({ isOpen, onClose }) => {
  // CRA useTheme() returns { theme, toggleTheme }; tolerate a flat
  // { isDarkMode, colors, toggleTheme } shape too.
  const themeContext = useTheme();
  const theme = themeContext.theme ?? themeContext;
  const asideRef = useRef(null);
  const closeButtonRef = useRef(null);
  const previouslyFocusedRef = useRef(null);
  const wasOpenRef = useRef(false);

  // Closed drawer must be neither keyboard-focusable nor exposed to
  // assistive tech. inert does both; aria-hidden (below) and the CSS
  // visibility transition back it up. React 19 passes inert through as
  // a boolean, but set the DOM property in the ref callback too so the
  // state is correct even if the attribute is rendered as a string
  // (inert="false" would still be inert by mere presence).
  const setAsideRef = useCallback(
    (node) => {
      asideRef.current = node;
      if (node) node.inert = !isOpen;
    },
    [isOpen]
  );

  // Return focus to the opener (the hamburger) when the drawer closes
  // with focus inside it, e.g. Escape from a link or clicking the close
  // button; applying inert would otherwise drop focus to <body>. If
  // focus is already somewhere sensible outside (overlay click with
  // focus still on the hamburger), leave it alone.
  useEffect(() => {
    if (isOpen) {
      if (!wasOpenRef.current) {
        previouslyFocusedRef.current = document.activeElement;
      }
    } else if (wasOpenRef.current) {
      const previous = previouslyFocusedRef.current;
      const active = document.activeElement;
      if (
        previous instanceof HTMLElement &&
        previous.isConnected &&
        !asideRef.current?.contains(previous) &&
        (active === document.body || asideRef.current?.contains(active))
      ) {
        previous.focus({ preventScroll: true });
      }
      previouslyFocusedRef.current = null;
    }
    wasOpenRef.current = isOpen;
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const scrollY = window.scrollY;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };

    document.addEventListener("keydown", handleKeyDown);
    // Fixed-body lock: pinning the body at -scrollY keeps the page
    // visually in place, but the scrollbar disappears and the layout
    // widens, shifting everything behind the drawer. Reserve the
    // scrollbar's width as body padding (border-box so width:100%
    // includes it), same compensation as the modals.
    const previousPaddingRight = document.body.style.paddingRight;
    const previousBoxSizing = document.body.style.boxSizing;
    const scrollbarWidth =
      window.innerWidth - document.documentElement.clientWidth;
    if (scrollbarWidth > 0) {
      const currentPaddingRight =
        parseFloat(window.getComputedStyle(document.body).paddingRight) || 0;
      document.body.style.paddingRight = `${currentPaddingRight + scrollbarWidth}px`;
      document.body.style.boxSizing = "border-box";
    }
    document.body.style.position = "fixed";
    document.body.style.top = `-${scrollY}px`;
    document.body.style.width = "100%";
    closeButtonRef.current?.focus({ preventScroll: true });

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.position = "";
      document.body.style.top = "";
      document.body.style.width = "";
      document.body.style.paddingRight = previousPaddingRight;
      document.body.style.boxSizing = previousBoxSizing;
      window.scrollTo(0, scrollY);
    };
  }, [isOpen, onClose]);

  return (
    <>
      <div
        className={`mobile-sidebar-overlay${isOpen ? " is-open" : ""}`}
        style={{
          "--mobile-sidebar-overlay": theme.isDarkMode
            ? "rgba(0,0,0,0.6)"
            : "rgba(0,0,0,0.35)",
        }}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        ref={setAsideRef}
        inert={!isOpen}
        className={`mobile-sidebar${isOpen ? " is-open" : ""}`}
        style={{
          "--mobile-sidebar-bg": theme.colors.cardBackground,
          "--mobile-sidebar-border": theme.colors.border,
          "--mobile-sidebar-accent": theme.colors.accent,
          "--mobile-sidebar-shadow": theme.isDarkMode
            ? "inset 0 0 0 1px rgba(255,255,255,0.02)"
            : "none",
        }}
        aria-label="Ramya Iyer profile and navigation"
        aria-hidden={!isOpen}
      >
        <button
          ref={closeButtonRef}
          type="button"
          className="mobile-sidebar__close"
          onClick={onClose}
          title="Close sidebar"
          aria-label="Close sidebar"
        >
          ×
        </button>

        <div className="mobile-sidebar__scroll">
          <SidebarContent />
        </div>
      </aside>
    </>
  );
};

export default MobileSidebar;
