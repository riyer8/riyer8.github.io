import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/playfair-display/400.css";
import "@fontsource/playfair-display/500.css";
import "@fontsource/playfair-display/600.css";
import "@fontsource/playfair-display/700.css";
import "@fontsource/playfair-display/400-italic.css";
import "@fontsource/playfair-display/500-italic.css";
import "@fontsource/playfair-display/600-italic.css";
import "@fontsource/playfair-display/700-italic.css";
import "../styles/globals.css";
import Providers from "@/components/Providers";
import { listPolaroidImages } from "@/lib/polaroidImages";

export const metadata = {
  metadataBase: new URL("https://riyer8.github.io"),
  title: "Ramya Iyer",
  description: "Ramya Iyer.",
  robots: { index: true, follow: true },
  referrer: "strict-origin-when-cross-origin",
  icons: {
    icon: [{ url: "/assets/pageIcon.png", type: "image/png" }],
    apple: [{ url: "/assets/pageIcon.png", type: "image/png" }],
  },
  openGraph: {
    title: "Ramya Iyer",
    description: "Ramya Iyer.",
    type: "website",
    url: "https://riyer8.github.io/",
    siteName: "ramya iyer",
    locale: "en_US",
    images: [
      {
        url: "https://riyer8.github.io/assets/pageIcon.png",
        width: 500,
        height: 500,
        alt: "Ramya Iyer",
      },
    ],
  },
  twitter: {
    card: "summary",
    creator: "@ramya_iyer1",
    site: "@ramya_iyer1",
  },
  alternates: { canonical: "https://riyer8.github.io/" },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  colorScheme: "light dark",
  themeColor: "#f8f9fa",
};

// Pre-paint theme + intro decision, verbatim behavior from CRA public/index.html.
const prePaintScript = `(function(){try{var dark=null;try{var saved=localStorage.getItem("theme");if(saved!==null){var parsed=JSON.parse(saved);if(typeof parsed==="boolean")dark=parsed;}}catch(e){}if(dark===null){try{dark=window.matchMedia("(prefers-color-scheme: dark)").matches;}catch(e){dark=false;}}document.documentElement.setAttribute("data-theme",dark?"dark":"light");document.documentElement.style.colorScheme=dark?"dark":"light";var themeColor=document.querySelector('meta[name="theme-color"]');if(themeColor)themeColor.setAttribute("content",dark?"#1a1a1a":"#f8f9fa");var path=location.pathname.replace(/\\/index\\.html$/i,"").replace(/\\/+$/,"")||"/";var seen=false;try{seen=sessionStorage.getItem("homeIntroSeen")==="true";}catch(e){}if(path!=="/"||seen){document.documentElement.setAttribute("data-skip-intro","true");return;}if(dark)document.documentElement.setAttribute("data-intro-theme","dark");}catch(e){document.documentElement.setAttribute("data-skip-intro","true");}})();`;

const gaScript = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-DZFKV1JFFE',{'send_page_view':false});`;

const introCoverCss = `
html{background-color:#f8f9fa;color-scheme:light}
html[data-theme="dark"]{background-color:#1a1a1a;color-scheme:dark}
#home-intro-cover{display:block;position:fixed;inset:0;z-index:10000;background-color:#f8f9fa;opacity:1;pointer-events:auto;transition:opacity var(--intro-cover-fade-ms,650ms) cubic-bezier(0.22,1,0.36,1)}
#home-intro-cover .home-intro-cover__grid,#home-intro-cover .home-intro-cover__wash,#home-intro-cover .home-intro-cover__vignette{position:absolute;inset:0}
#home-intro-cover .home-intro-cover__grid{background-image:linear-gradient(90deg,rgba(78,205,196,0.15) 1px,transparent 1px),linear-gradient(0deg,rgba(78,205,196,0.15) 1px,transparent 1px);background-size:40px 40px;opacity:0.45}
#home-intro-cover .home-intro-cover__wash{background-image:radial-gradient(ellipse at 20% 30%,rgba(78,205,196,0.12) 0%,transparent 55%),radial-gradient(ellipse at 80% 70%,rgba(255,179,71,0.10) 0%,transparent 55%);background-size:140% 140%,140% 140%;background-position:0% 0%,100% 100%}
#home-intro-cover .home-intro-cover__vignette{background:radial-gradient(ellipse at 50% 50%,transparent 55%,rgba(0,0,0,0.10) 100%)}
html[data-intro-theme="dark"] #home-intro-cover{background-color:#1a1a1a}
html[data-intro-theme="dark"] #home-intro-cover .home-intro-cover__grid{background-image:linear-gradient(90deg,rgba(78,205,196,0.2) 1px,transparent 1px),linear-gradient(0deg,rgba(78,205,196,0.2) 1px,transparent 1px);opacity:0.28}
html[data-intro-theme="dark"] #home-intro-cover .home-intro-cover__wash{background-image:radial-gradient(ellipse at 20% 30%,rgba(78,205,196,0.08) 0%,transparent 55%),radial-gradient(ellipse at 80% 70%,rgba(255,179,71,0.06) 0%,transparent 55%)}
html[data-intro-theme="dark"] #home-intro-cover .home-intro-cover__vignette{background:radial-gradient(ellipse at 50% 50%,transparent 55%,rgba(0,0,0,0.38) 100%)}
html[data-intro-fading] #home-intro-cover{opacity:0;pointer-events:none}
html[data-skip-intro] #home-intro-cover{display:none}
html:not([data-skip-intro]){overflow:hidden}
`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          async
          src="https://www.googletagmanager.com/gtag/js?id=G-DZFKV1JFFE"
        />
        <script dangerouslySetInnerHTML={{ __html: gaScript }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;0,6..72,600;0,6..72,700;1,6..72,400;1,6..72,500&family=IBM+Plex+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />
        <style dangerouslySetInnerHTML={{ __html: introCoverCss }} />
        <script dangerouslySetInnerHTML={{ __html: prePaintScript }} />
      </head>
      <body>
        <div id="home-intro-cover" aria-hidden="true">
          <div className="home-intro-cover__grid" />
          <div className="home-intro-cover__wash" />
          <div className="home-intro-cover__vignette" />
        </div>
        {/* Polaroid pool scanned from public/assets at build time
            (lib/polaroidImages.js) — dropping an image into
            assets/profile or assets/intro adds it to the intro. */}
        <Providers polaroidImages={listPolaroidImages()}>{children}</Providers>
      </body>
    </html>
  );
}
