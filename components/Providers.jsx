"use client";

/**
 * Providers — the Next.js equivalent of CRA src/App.js's provider
 * tree, mounted once by the root layout around {children}.
 *
 * Order matches CRA App.js exactly:
 *   ThemeProvider
 *     SiteToastProvider
 *       NowCardProvider          (renders the Now pill + dialog)
 *         ChangelogProvider      (renders the changelog modal)
 *           SeasonalAnimationProvider
 *             CommandPaletteProvider (renders the palette)
 *               PixelatedBackground, ThemeToggle,
 *               SeasonalToggleManager (holiday toggles),
 *               home intro wall (first visit to / per session),
 *               .app-shell
 *                 AnimatedLayout > {children}   (page transitions)
 *                 SiteFooter                    (outside the routes,
 *                                                as in CRA: it shows
 *                                                on 404/deep-dive too)
 *
 * AnimatedLayout is applied here, inside Providers, so the layout
 * only needs <Providers>{children}</Providers>. It is also exported
 * separately from components/chrome/AnimatedLayout.jsx if a page ever
 * needs it directly. AnalyticsTracker sat outside <App/> in CRA
 * src/index.js; it is rendered first here (it needs no providers).
 */
import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { ThemeProvider } from "@/components/theme/ThemeContext";
import ThemeToggle from "@/components/theme/ThemeToggle";
import { SiteToastProvider } from "@/components/SiteToast";
import { NowCardProvider } from "@/components/chrome/NowCard";
import { ChangelogProvider } from "@/components/chrome/ChangelogModal";
import { SeasonalAnimationProvider } from "@/components/chrome/SeasonalAnimationContext";
import { CommandPaletteProvider } from "@/components/chrome/CommandPalette";
import PixelatedBackground from "@/components/chrome/PixelatedBackground";
import SeasonalToggleManager from "@/components/chrome/ToggleManager";
import AnimatedLayout from "@/components/chrome/AnimatedLayout";
import SiteFooter from "@/components/chrome/SiteFooter";
import HomeLandingScreen from "@/components/chrome/HomeLandingScreen";
import {
  clearHomeIntroCover,
  markHomeIntroSeen,
  shouldPlayHomeIntro,
} from "@/components/chrome/homeIntroStorage";
import AnalyticsTracker from "@/components/chrome/AnalyticsTracker";
import { logConsoleEgg } from "@/components/chrome/consoleEgg";
import { formatPageTitle } from "@/lib/pageMetadata";

// Layout effect on the client, plain effect during SSR.
const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

const HomeIntroWall = ({ blocksInteraction, children }) => {
  return createPortal(
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 10001,
        pointerEvents: blocksInteraction ? "auto" : "none",
      }}
    >
      {children}
    </div>,
    document.body
  );
};

export default function Providers({ children, polaroidImages = [] }) {
  const pathname = usePathname() ?? "/";
  // Match prerendered HTML (intro skipped) to avoid hydration mismatches.
  // A layout effect then plays the intro for first visits this session.
  const [showLandingScreen, setShowLandingScreen] = useState(false);
  const [landingBlocksInteraction, setLandingBlocksInteraction] =
    useState(false);

  useEffect(() => {
    document.body.style.margin = "0";
    document.body.style.padding = "0";
    document.body.style.overflowX = "hidden";
    logConsoleEgg();
  }, []);

  useIsomorphicLayoutEffect(() => {
    if (!shouldPlayHomeIntro(pathname)) {
      clearHomeIntroCover();
      return undefined;
    }
    setShowLandingScreen(true);
    setLandingBlocksInteraction(true);
    return undefined;
  }, [pathname]);

  // Match homepage metadata during the loading intro so the tab title stays correct.
  useEffect(() => {
    if (showLandingScreen) {
      document.title = formatPageTitle();
    }
  }, [showLandingScreen]);

  const handleLandingFadeStart = useCallback(() => {
    setLandingBlocksInteraction(false);
  }, []);

  const handleLandingComplete = useCallback(() => {
    markHomeIntroSeen();
    clearHomeIntroCover();
    setShowLandingScreen(false);
  }, []);

  return (
    <>
      <AnalyticsTracker />
      <ThemeProvider>
        <SiteToastProvider>
          <NowCardProvider>
            <ChangelogProvider>
              <SeasonalAnimationProvider>
                <CommandPaletteProvider>
                  <PixelatedBackground />
                  <ThemeToggle />
                  <SeasonalToggleManager />
                  {showLandingScreen ? (
                    <HomeIntroWall
                      blocksInteraction={landingBlocksInteraction}
                    >
                      <HomeLandingScreen
                        polaroidImages={polaroidImages}
                        onFadeStart={handleLandingFadeStart}
                        onComplete={handleLandingComplete}
                      />
                    </HomeIntroWall>
                  ) : null}
                  <div className="app-shell">
                    <AnimatedLayout>{children}</AnimatedLayout>
                    <SiteFooter />
                  </div>
                </CommandPaletteProvider>
              </SeasonalAnimationProvider>
            </ChangelogProvider>
          </NowCardProvider>
        </SiteToastProvider>
      </ThemeProvider>
    </>
  );
}
