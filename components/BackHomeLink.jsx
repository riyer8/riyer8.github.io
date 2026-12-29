"use client";

import Link from "next/link";
import { useTheme } from "@/components/theme/ThemeContext";
import "./BackHomeLink.css";

const BackHomeLink = ({ className = "", label = "home" }) => {
  const { theme } = useTheme();

  return (
    <Link
      href="/"
      className={`back-home-link${theme.isDarkMode ? " back-home-link--dark" : ""}${className ? ` ${className}` : ""}`}
      style={{
        "--bh-bg": theme.isDarkMode
          ? "rgba(255,255,255,0.04)"
          : theme.colors.accent,
        "--bh-color": theme.isDarkMode ? theme.colors.text : "#fff",
        "--bh-border": theme.colors.border,
        "--bh-accent": theme.colors.accent,
      }}
    >
      <span className="back-home-link__btn">← {label}</span>
    </Link>
  );
};

export default BackHomeLink;
