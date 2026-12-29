"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "@/components/theme/ThemeContext";
import BrandName from "@/components/BrandName";
import EmailCopy from "@/components/EmailCopy";
import { SITE } from "@/lib/siteMetadata";
import ProfilePhoto from "../profile/ProfilePhoto";
import { TAGLINE } from "./tagline";
import "./SidebarContent.css";

const ON_HERE = [
  { label: "about", to: "/ramya", handle: "/ramya" },
  { label: "recent reads", to: "/recent-reads", handle: "/recent-reads" },
  { label: "favorite places", handle: "/ now ↗", nowTab: "uses" },
];

const OTHER_PLACES = [
  { label: "github", href: SITE.profiles.github, handle: "riyer8 ↗" },
  { label: "twitter", href: SITE.profiles.x, handle: "ramya_iyer1 ↗" },
  { label: "substack", href: SITE.profiles.substack, handle: "ramyai ↗" },
  { label: "google scholar", href: SITE.profiles.scholar, handle: "profile ↗" },
  { label: "linkedin", href: SITE.profiles.linkedin, handle: "ramya-i ↗" },
];

const PlaceLink = ({ item }) => {
  const pathname = usePathname();
  // trailingSlash export: "/ramya/" must still match CRA's "/ramya".
  const normalizedPathname =
    pathname && pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const isActive = Boolean(item.to) && normalizedPathname === item.to;
  const className = `sidebar-content__place-link${isActive ? " sidebar-content__place-link--active" : ""}`;
  const body = (
    <>
      <span className="sidebar-content__place-name">{item.label}</span>
      <span className="sidebar-content__place-handle">{item.handle}</span>
    </>
  );

  if (item.nowTab) {
    return (
      <button
        type="button"
        className={className}
        onClick={() => {
          window.dispatchEvent(
            new CustomEvent("ramya:open-now", { detail: { tab: item.nowTab } })
          );
        }}
      >
        {body}
      </button>
    );
  }

  if (item.to) {
    return (
      <Link href={item.to} className={className}>
        {body}
      </Link>
    );
  }

  return (
    <a
      href={item.href}
      className={className}
      target="_blank"
      rel="noopener noreferrer"
    >
      {body}
    </a>
  );
};

const LinkGroup = ({ title, items }) => (
  <div className="sidebar-content__link-group">
    <p className="sidebar-content__places-label">{title}</p>
    <ul className="sidebar-content__places-list">
      {items.map((item) => (
        <li key={item.label}>
          <PlaceLink item={item} />
        </li>
      ))}
    </ul>
  </div>
);

const SidebarContent = () => {
  // CRA useTheme() returns { theme, toggleTheme }; tolerate a flat
  // { isDarkMode, colors, toggleTheme } shape too.
  const themeContext = useTheme();
  const theme = themeContext.theme ?? themeContext;

  return (
    <div
      className={`sidebar-content${theme.isDarkMode ? " sidebar-content--dark" : ""}`}
      style={{
        "--sidebar-text": theme.colors.text,
        "--sidebar-muted": theme.colors.textSecondary,
        "--sidebar-accent": theme.colors.accent,
        "--sidebar-accent-text": theme.colors.accentText,
        color: theme.colors.text,
        fontFamily: theme.fonts?.base || "var(--font-ui)",
      }}
    >
      <h1 className="sidebar-content__name">
        <BrandName to="/ramya" ariaLabel="Ramya Iyer — about" />
      </h1>

      <p className="sidebar-content__tagline">{TAGLINE}</p>

      <EmailCopy className="sidebar-content__email" />

      <div className="sidebar-content__photo">
        <ProfilePhoto />
      </div>

      <nav className="sidebar-content__places" aria-label="Site and social links">
        <LinkGroup title="this site" items={ON_HERE} />
        <LinkGroup title="the web" items={OTHER_PLACES} />
      </nav>
    </div>
  );
};

export default SidebarContent;
