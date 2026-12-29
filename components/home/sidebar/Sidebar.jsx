"use client";

import { useState, useEffect } from "react";
import SidebarContent from "./SidebarContent";

const Sidebar = () => {
  // Desktop-first initial render matches the CRA prerender (1440px);
  // the effect below corrects to the real width on mount, so SSR
  // markup and first client render agree (no hydration mismatch).
  const [shouldCollapseSidebar, setShouldCollapseSidebar] = useState(false);
  useEffect(() => {
    const checkScreenSize = () => {
      setShouldCollapseSidebar(window.innerWidth <= 900);
    };

    checkScreenSize();
    window.addEventListener("resize", checkScreenSize);
    return () => window.removeEventListener("resize", checkScreenSize);
  }, []);

  // Shared homepage top line: the name block starts at the same
  // 2.75rem offset as the status ticker box (MainContent top
  // padding 1.25rem + ticker margin-top 1.5rem in HomeFeed.css).
  // This restores the older, higher placement while keeping the
  // name and ticker level at every desktop height. Short-height
  // compaction is CSS-only (SidebarContent.css max-height).
  const topPadding = "2.75rem";

  const sidebarStyle = {
    // Old proportions, without the old clipping: a slimmer basis
    // and much smaller gutters than the 26vw / 5vw version, while
    // the 18.5rem floor keeps narrow-desktop content wide.
    // Content width (basis - left - right padding):
    //   950px: 296   - 23.75 - 16   = 256.25px
    //  1200px: 296   - 30    - 18   = 248px
    //  1440px: 316.8 - 36    - 21.6 = 259.2px
    //  1920px: 368   - 48    - 24   = 296px
    // The name (~212px at its 2.5rem floor), email (~207px with
    // the copy glyph), tagline and widest nav row (~210px) all
    // fit the 248px minimum content width above.
    flex: "0 0 clamp(18.5rem, 22vw, 23rem)",
    width: "clamp(18.5rem, 22vw, 23rem)",
    minWidth: 0,
    padding: `${topPadding} clamp(1rem, 1.5vw, 1.5rem) 1rem clamp(1.25rem, 2.5vw, 3rem)`,
    display: shouldCollapseSidebar ? "none" : "flex",
    flexDirection: "column",
    justifyContent: "flex-start",
    background: "transparent",
    // Normal document flow: the sidebar scrolls at the same pace
    // as the main column (no sticky/fixed positioning, no internal
    // scroll box), so every row — LinkedIn included — is reached
    // by ordinary page scroll, fully visible before the footer,
    // which is a sibling below the route area in the app shell.
    // alignSelf keeps it from stretching to the full row height.
    alignSelf: "flex-start",
    boxSizing: "border-box",
  };

  return (
    <div className="desktop-sidebar" style={sidebarStyle}>
      {/* Collapsed (<=900px) this sidebar is display:none and the mobile
          drawer renders SidebarContent instead. Rendering it here too
          put a second <h1> (and duplicate nav links) in the DOM, so
          only render it when this sidebar is actually shown. Desktop
          rendering is unchanged. */}
      {shouldCollapseSidebar ? null : <SidebarContent />}
    </div>
  );
};

export default Sidebar;
