"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTheme } from "@/components/theme/ThemeContext";
import "./EmailCopy.css";

// Single source of truth for the displayed/copied email address.
export const EMAIL_ADDRESS = "ramya1@alumni.stanford.edu";

const copyText = async (text) => {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
  } catch {
    // fall through to the legacy path
  }
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  textarea.setSelectionRange(0, text.length);
  let copied = false;
  try {
    copied = document.execCommand("copy");
  } finally {
    document.body.removeChild(textarea);
  }
  if (!copied) throw new Error("copy failed");
};

// Copy-only email display: clicking copies, never opens a mail app.
const EmailCopy = ({ className = "" }) => {
  const { theme } = useTheme();
  const [toast, setToast] = useState(null); // "copied" | "failed" | null
  const timerRef = useRef(null);
  const fallbackRef = useRef(null);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  useEffect(() => {
    if (toast === "failed" && fallbackRef.current) {
      const range = document.createRange();
      range.selectNodeContents(fallbackRef.current);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
  }, [toast]);

  const show = (kind) => {
    window.clearTimeout(timerRef.current);
    setToast(kind);
    timerRef.current = window.setTimeout(
      () => setToast(null),
      kind === "failed" ? 8000 : 2000
    );
  };

  const handleCopy = async () => {
    try {
      await copyText(EMAIL_ADDRESS);
      show("copied");
    } catch {
      show("failed");
    }
  };

  return (
    <>
      <button
        type="button"
        className={`email-copy${className ? ` ${className}` : ""}`}
        aria-label={`Copy email address ${EMAIL_ADDRESS}`}
        title="copy email"
        onClick={handleCopy}
      >
        <span className="email-copy__address">{EMAIL_ADDRESS}</span>
        <span className="email-copy__icon" aria-hidden="true">
          ⧉
        </span>
      </button>
      {toast
        ? createPortal(
            <div
              className="email-copy-toast"
              style={{
                "--toast-text": theme.colors.text,
                "--toast-border": theme.colors.border,
                "--toast-surface": theme.colors.cardBackground,
                "--toast-shadow": theme.isDarkMode
                  ? "0 8px 24px rgba(0, 0, 0, 0.35)"
                  : "0 8px 24px rgba(0, 0, 0, 0.12)",
              }}
              role="status"
              aria-live="polite"
            >
              {toast === "copied" ? (
                "copied, talk soon!"
              ) : (
                <>
                  copy failed —{" "}
                  <span ref={fallbackRef} className="email-copy-toast__address">
                    {EMAIL_ADDRESS}
                  </span>
                </>
              )}
            </div>,
            document.body
          )
        : null}
    </>
  );
};

export default EmailCopy;
