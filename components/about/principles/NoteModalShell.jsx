"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  getNoteModalTransitions,
  noteModalContentVariants,
} from "./noteModalMotion";
import "./NoteModal.css";

const NoteModalShell = ({
  isOpen,
  contentKey,
  titleId,
  labels,
  themeVars,
  panelClassName = "",
  panelStyle,
  cardClassName = "",
  closeVariant = "panel",
  direction = 0,
  onClose,
  onPrevious,
  onNext,
  hasPrevious,
  hasNext,
  children,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const transitions = getNoteModalTransitions(prefersReducedMotion);
  // Next prerenders client components on the server, where the
  // createPortal(document.body) below cannot run. The modal starts
  // closed and can only open after hydration, so rendering nothing
  // until mounted changes nothing visible.
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const closeButtonRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowLeft" && hasPrevious) onPrevious();
      if (event.key === "ArrowRight" && hasNext) onNext();
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose, onPrevious, onNext, hasPrevious, hasNext]);

  // Scroll lock + focus, keyed on open/closed only so prev/next
  // stepping neither unlocks/relocks nor moves focus. Locking scroll
  // removes the scrollbar and widens the layout, making the page
  // behind jump; reserve the scrollbar's width as body padding first
  // (same compensation as the command palette / Now modal). Focus
  // moves in and back out with preventScroll so the page behind
  // never scrolls to the modal or the opener.
  useEffect(() => {
    if (!isOpen) return undefined;
    const previouslyFocused = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    const previousPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth =
      window.innerWidth - document.documentElement.clientWidth;
    if (scrollbarWidth > 0) {
      const currentPaddingRight =
        parseFloat(window.getComputedStyle(document.body).paddingRight) || 0;
      document.body.style.paddingRight = `${currentPaddingRight + scrollbarWidth}px`;
    }
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = previousOverflow;
      document.body.style.paddingRight = previousPaddingRight;
      const active = document.activeElement;
      if (
        previouslyFocused instanceof HTMLElement &&
        previouslyFocused !== document.body &&
        previouslyFocused.isConnected &&
        (active === document.body || active?.closest?.(".note-modal"))
      ) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [isOpen]);

  const content = (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="note-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          style={themeVars}
          initial={false}
        >
          <motion.button
            type="button"
            className="note-modal__backdrop"
            aria-label={labels.backdrop}
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={transitions.backdrop}
          />

          <motion.div
            className="note-modal__panel-wrap"
            initial={
              prefersReducedMotion
                ? false
                : { opacity: 0, scale: 0.96, y: 18 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              prefersReducedMotion
                ? undefined
                : { opacity: 0, scale: 0.98, y: 10 }
            }
            transition={transitions.panel}
          >
            {hasPrevious && (
              <button
                type="button"
                className="note-modal__nav note-modal__nav--prev"
                onClick={onPrevious}
                aria-label={labels.previous}
              >
                ‹
              </button>
            )}

            <motion.div
              className={["note-modal__panel", panelClassName].filter(Boolean).join(" ")}
              style={panelStyle}
              layout
              transition={{ layout: transitions.layout }}
              onClick={(event) => event.stopPropagation()}
            >
              <button
                ref={closeButtonRef}
                type="button"
                className={`note-modal__close note-modal__close--${closeVariant}`}
                onClick={onClose}
                aria-label={labels.close}
              >
                ×
              </button>

              <div className="note-modal__content-stage">
                <AnimatePresence mode="wait" initial={false} custom={direction}>
                  <motion.div
                    key={contentKey}
                    className={["note-modal__card", cardClassName].filter(Boolean).join(" ")}
                    custom={direction}
                    variants={noteModalContentVariants}
                    initial={prefersReducedMotion ? false : "enter"}
                    animate="center"
                    exit={prefersReducedMotion ? undefined : "exit"}
                    transition={transitions.content}
                  >
                    {children}
                  </motion.div>
                </AnimatePresence>
              </div>

              <div className="note-modal__mobile-nav">
                {hasPrevious && (
                  <button type="button" onClick={onPrevious}>
                    ← Previous
                  </button>
                )}
                {hasNext && (
                  <button type="button" onClick={onNext}>
                    Next →
                  </button>
                )}
              </div>
            </motion.div>

            {hasNext && (
              <button
                type="button"
                className="note-modal__nav note-modal__nav--next"
                onClick={onNext}
                aria-label={labels.next}
              >
                ›
              </button>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (!mounted) return null;
  return createPortal(content, document.body);
};

export default NoteModalShell;
