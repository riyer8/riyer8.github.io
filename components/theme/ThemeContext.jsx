"use client";

import React, { createContext, useContext, useState, useEffect, useLayoutEffect, useRef } from 'react';

// Layout effect on the client (sync before paint), plain effect during
// SSR so React does not warn about useLayoutEffect on the server.
const useIsomorphicLayoutEffect =
    typeof window !== 'undefined' ? useLayoutEffect : useEffect;

/* Stored choice wins; with none (or a corrupt one) the first visit
   follows prefers-color-scheme. The pre-paint script in the root
   layout (verbatim from CRA public/index.html) applies the same rule
   to <html> before first paint. */
const readStoredTheme = () => {
    try {
        const saved = localStorage.getItem('theme');
        if (saved === null) return null;
        const parsed = JSON.parse(saved);
        return typeof parsed === 'boolean' ? parsed : null;
    } catch {
        return null;
    }
};

const systemPrefersDark = () =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;

const ThemeContext = createContext(null);

export const useTheme = () => {
    const context = useContext(ThemeContext);
    if (!context) {
        throw new Error('useTheme must be used within a ThemeProvider');
    }
    return context;
};

export const ThemeProvider = ({ children }) => {
    // Next.js static export renders this on the server, where there is
    // no stored/system choice, so the first render is always light
    // (matching the exported HTML). A layout effect then syncs the
    // stored/system choice before paint; the layout's pre-paint script
    // has already set data-theme/color-scheme/meta, so there is no
    // flash. CRA read localStorage in the initializer instead.
    const [isDarkMode, setIsDarkMode] = useState(false);
    // Only an explicit toggle becomes a stored choice; following the
    // system preference must not freeze it into localStorage, or later
    // system changes would never be picked up.
    const hasExplicitChoiceRef = useRef(false);
    const hasSyncedRef = useRef(false);

    useIsomorphicLayoutEffect(() => {
        const stored = readStoredTheme();
        hasExplicitChoiceRef.current = stored !== null;
        setIsDarkMode(stored !== null ? stored : systemPrefersDark());
    }, []);

    useEffect(() => {
        // Skip the mount run: it still closes over the pre-sync light
        // value and must not overwrite a stored dark choice. The sync
        // re-render (or a later toggle) runs this again with the real
        // value, exactly like CRA's mount write of the same value.
        if (!hasSyncedRef.current) {
            hasSyncedRef.current = true;
            return;
        }
        if (!hasExplicitChoiceRef.current) return;
        try {
            localStorage.setItem('theme', JSON.stringify(isDarkMode));
        } catch {
            // Storage unavailable (private mode etc.) — theme still
            // applies for this session.
        }
    }, [isDarkMode]);

    useEffect(() => {
        if (typeof window.matchMedia !== 'function') return undefined;
        const query = window.matchMedia('(prefers-color-scheme: dark)');
        const onChange = (event) => {
            if (!hasExplicitChoiceRef.current) setIsDarkMode(event.matches);
        };
        query.addEventListener?.('change', onChange);
        return () => query.removeEventListener?.('change', onChange);
    }, []);

    const toggleTheme = () => {
        hasExplicitChoiceRef.current = true;
        setIsDarkMode(prev => !prev);
    };

    const theme = {
        isDarkMode,

        colors: {
            /* Core surfaces */
            background: isDarkMode ? '#1a1a1a' : '#f8f9fa',
            cardBackground: isDarkMode
                ? 'rgba(40, 40, 40, 0.9)'
                : 'rgba(255, 255, 255, 0.9)',

            /* Text */
            text: isDarkMode ? '#ececec' : '#333333',
            textSecondary: isDarkMode ? '#c6c6c6' : '#666666',

            /* Brand accents (DO NOT animate icons with these) */
            accent: '#4ECDC4',
            /* Accent for TEXT and focus outlines only. The bright teal
               is ~1.84:1 on the light background (unreadable as text),
               so light mode uses the darker teal (~5.19:1 on #f8f9fa,
               ~5.47:1 on white cards); dark mode keeps the bright teal
               (~9.0:1 on #1a1a1a). Fills, borders, dots and hover
               backgrounds keep using `accent` in both modes. */
            accentText: isDarkMode ? '#4ECDC4' : '#0F766E',
            accentSecondary: '#FFB347',

            /* Borders / UI chrome */
            border: isDarkMode
                ? 'rgba(78, 205, 196, 0.2)'
                : 'rgba(78, 205, 196, 0.15)',

            /* Background-only decorative accents */
            backgroundAccentPrimary: isDarkMode
                ? 'rgba(78, 205, 196, 0.08)'
                : 'rgba(78, 205, 196, 0.12)',

            backgroundAccentSecondary: isDarkMode
                ? 'rgba(255, 179, 71, 0.06)'
                : 'rgba(255, 179, 71, 0.10)',
        },

        fonts: {
            brand: '"Playfair Display", Georgia, "Times New Roman", serif',
            base: '"Inter", -apple-system, BlinkMacSystemFont, sans-serif',
            heading: '"Inter", -apple-system, BlinkMacSystemFont, sans-serif',
        }
    };

    useIsomorphicLayoutEffect(() => {
        const root = document.documentElement;
        root.style.setProperty('--font-brand', theme.fonts.brand);
        root.style.setProperty('--font-ui', theme.fonts.base);
        /* Global accent tokens so plain CSS (e.g. the focus-visible
           outline in index.css) can use the text-safe accent without
           every component threading an inline variable. Defaults for
           first paint / prerender live in styles/typography.css. */
        root.style.setProperty('--accent', theme.colors.accent);
        root.style.setProperty('--accent-text', theme.colors.accentText);
        /* Native chrome (scrollbars, form controls, overscroll) and
           the browser UI tint follow the active theme. */
        root.style.colorScheme = isDarkMode ? 'dark' : 'light';
        root.dataset.theme = isDarkMode ? 'dark' : 'light';
        let themeColor = document.head.querySelector('meta[name="theme-color"]');
        if (!themeColor) {
            themeColor = document.createElement('meta');
            themeColor.setAttribute('name', 'theme-color');
            document.head.appendChild(themeColor);
        }
        themeColor.setAttribute('content', theme.colors.background);
    }, [theme.fonts.brand, theme.fonts.base, theme.colors.accent, theme.colors.accentText, theme.colors.background, isDarkMode]);

    return (
        <ThemeContext.Provider value={{ theme, toggleTheme }}>
            {children}
        </ThemeContext.Provider>
    );
};
