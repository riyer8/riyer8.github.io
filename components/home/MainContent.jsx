"use client";

import { useState, useEffect } from "react";
import MobileSidebar from "./sidebar/MobileSidebar";
import Link from "next/link";
import { TAGLINE } from "./sidebar/tagline";
import HomeFeed from "./feed/HomeFeed";
import { useTheme } from "@/components/theme/ThemeContext";
import { FaBars } from "react-icons/fa";

const MainContent = () => {
  // CRA useTheme() returns { theme, toggleTheme }; tolerate a flat
  // { isDarkMode, colors, toggleTheme } shape too.
  const themeContext = useTheme();
  const theme = themeContext.theme ?? themeContext;
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  // Desktop-first initial render matches the CRA prerender (1440px);
  // the effect below corrects to the real width on mount, so SSR
  // markup and first client render agree (no hydration mismatch).
  const [shouldCollapseSidebar, setShouldCollapseSidebar] = useState(false);

  useEffect(() => {
    const checkScreenSize = () => {
      setShouldCollapseSidebar(window.innerWidth <= 900);
    };

    const debouncedResize = (() => {
      let timeoutId;
      return () => {
        clearTimeout(timeoutId);
        timeoutId = setTimeout(checkScreenSize, 150);
      };
    })();

    checkScreenSize();
    window.addEventListener("resize", debouncedResize);
    return () => window.removeEventListener("resize", debouncedResize);
  }, []);

  const pageLayoutStyle = {
    display: "flex",
    width: "100%",
    minWidth: 0,
  };

  const mainColumnStyle = {
    flex: 1,
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
  };

  const centeredContentStyle = {
    width: "100%",
    maxWidth: "74rem",
    minWidth: 0,
    // Older, calmer proportions: a smaller sidebar-to-feed gap
    // and right gutter than the previous 4.5vw / 3vw padding,
    // with a slightly wider measure so wide screens do not feel
    // squeezed toward the center. Collapsed (mobile) keeps
    // 1.25rem sides. Bottom padding clears the fixed Now pill.
    // Desktop top padding is 1.25rem so the status ticker box
    // (margin-top 1.5rem in HomeFeed.css) starts at 2.75rem —
    // the same top line as the sidebar name block (Sidebar.js).
    padding: shouldCollapseSidebar
      ? "1.25rem 1.25rem 4.5rem"
      : "1.25rem clamp(1.25rem, 2vw, 2rem) 4.5rem clamp(1.75rem, 3vw, 3rem)",
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    textAlign: "left",
    boxSizing: "border-box",
  };

  const mobileHeaderStyle = {
    display: shouldCollapseSidebar ? "flex" : "none",
    justifyContent: "flex-start",
    alignItems: "center",
    gap: "0.75rem",
    // Compact: the centered content already pads 1.25rem all round.
    // Right padding keeps name/tagline clear of the fixed theme
    // toggle in the top-right corner.
    padding: "0.25rem 3.5rem 1rem 0",
    width: "100%",
    boxSizing: "border-box",
  };

  const mobileHeaderTextStyle = {
    minWidth: 0,
  };

  const mobileHeaderNameStyle = {
    margin: 0,
    fontFamily: "var(--font-brand)",
    fontSize: "1.4rem",
    fontWeight: "var(--weight-bold)",
    lineHeight: 1.1,
    letterSpacing: "-0.01em",
    color: theme.colors.text,
  };

  const mobileHeaderTaglineStyle = {
    margin: "0.15rem 0 0",
    fontFamily: "var(--font-ui)",
    fontSize: "0.8125rem",
    lineHeight: 1.35,
    color: theme.colors.textSecondary,
  };

  const hamburgerStyle = {
    fontSize: "1.8rem",
    color: theme.colors.accentText,
    cursor: "pointer",
    background: "none",
    border: "none",
    padding: "0.5rem",
    flexShrink: 0,
    transition: "transform 0.2s ease",
  };

  return (
    <main style={pageLayoutStyle}>
      <div style={mainColumnStyle}>
        <div style={centeredContentStyle}>
          <div style={mobileHeaderStyle}>
            <button
              style={hamburgerStyle}
              onClick={() => setIsMobileSidebarOpen(true)}
              aria-label="Open sidebar"
            >
              <FaBars />
            </button>
            {/* Name + tagline without opening the drawer. Plain <p>
                elements, not an <h1>: the drawer SidebarContent owns
                the page h1, so this must not duplicate it. */}
            <div style={mobileHeaderTextStyle}>
              <p style={mobileHeaderNameStyle}>
                <Link
                  href="/ramya"
                  style={{ color: "inherit", textDecoration: "none" }}
                  aria-label="Ramya Iyer — about"
                >
                  Ramya Iyer
                </Link>
              </p>
              <p style={mobileHeaderTaglineStyle}>{TAGLINE}</p>
            </div>
          </div>

          <HomeFeed />
        </div>
      </div>

      {shouldCollapseSidebar && (
        <MobileSidebar
          isOpen={isMobileSidebarOpen}
          onClose={() => setIsMobileSidebarOpen(false)}
        />
      )}
    </main>
  );
};

export default MainContent;
