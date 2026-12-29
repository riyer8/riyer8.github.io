"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useTheme } from "@/components/theme/ThemeContext";
// Same single source the home sidebar reads (CRA: src/assets/profile/);
// SRC_BY_FILENAME maps filenames to /assets/profile/<file> public URLs.
import carouselPhotos from "@/components/home/profile/aboutCarouselPhotos.json";
import { SRC_BY_FILENAME } from "@/components/home/profile/profilePhotos";
import "./AboutCarousel.css";

const PHOTOS = carouselPhotos.photos
  .map((entry) => ({
    src: SRC_BY_FILENAME[entry.file],
    alt: typeof entry.alt === "string" && entry.alt.trim() ? entry.alt : "Ramya Iyer",
    caption: typeof entry.caption === "string" ? entry.caption : "",
  }))
  .filter((p) => p.src != null);

const AUTO_ADVANCE_MS = 5500;
const CROSSFADE_EASE = [0.22, 1, 0.36, 1];

const AboutCarousel = () => {
  const { theme } = useTheme();
  const prefersReducedMotion = useReducedMotion();
  const [index, setIndex] = useState(0);
  // Autoplay pauses while the pointer is over the carousel or focus
  // is inside it, so a photo never changes under someone reading
  // the caption or tabbing through the controls.
  const [hoverPaused, setHoverPaused] = useState(false);
  const [focusPaused, setFocusPaused] = useState(false);
  const paused = hoverPaused || focusPaused;

  const slideTransition = prefersReducedMotion
    ? { duration: 0 }
    : { duration: 0.72, ease: CROSSFADE_EASE };

  const captionTransition = prefersReducedMotion
    ? { duration: 0 }
    : { duration: 0.5, ease: CROSSFADE_EASE };

  const goTo = useCallback((nextIndex) => {
    setIndex((nextIndex + PHOTOS.length) % PHOTOS.length);
  }, []);

  const goNext = useCallback(() => {
    goTo(index + 1);
  }, [goTo, index]);

  const goPrev = useCallback(() => {
    goTo(index - 1);
  }, [goTo, index]);

  useEffect(() => {
    if (paused || prefersReducedMotion) return undefined;

    const timer = window.setInterval(goNext, AUTO_ADVANCE_MS);
    return () => window.clearInterval(timer);
  }, [goNext, paused, prefersReducedMotion]);

  // Arrow keys only act when focus is inside the carousel (this
  // handler sits on its container, so keys elsewhere on the page —
  // including inside the principle modal, which lives outside this
  // subtree — never advance the photos).
  const onCarouselKeyDown = (event) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    const target = event.target;
    if (
      target instanceof HTMLElement &&
      (target.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
    ) {
      return;
    }
    event.preventDefault();
    if (event.key === "ArrowRight") goNext();
    if (event.key === "ArrowLeft") goPrev();
  };

  const active = PHOTOS[index];

  return (
    <div
      className="about-carousel"
      style={{
        "--carousel-accent": theme.colors.accent,
        "--carousel-border": theme.colors.border,
        "--carousel-muted": theme.colors.textSecondary,
      }}
      onMouseEnter={() => setHoverPaused(true)}
      onMouseLeave={() => setHoverPaused(false)}
      onFocus={() => setFocusPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setFocusPaused(false);
        }
      }}
      onKeyDown={onCarouselKeyDown}
    >
      <div
        className="about-carousel__frame"
        aria-roledescription="carousel"
        aria-label="Photo gallery"
      >
        <AnimatePresence mode="sync" initial={false}>
          <motion.img
            key={active.src}
            src={active.src}
            alt={active.alt}
            width={800}
            height={1000}
            loading="eager"
            decoding="async"
            className="about-carousel__slide"
            draggable={false}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={slideTransition}
          />
        </AnimatePresence>

        <button
          type="button"
          className="about-carousel__nav about-carousel__nav--prev"
          onClick={goPrev}
          aria-label="Previous photo"
        >
          ‹
        </button>
        <button
          type="button"
          className="about-carousel__nav about-carousel__nav--next"
          onClick={goNext}
          aria-label="Next photo"
        >
          ›
        </button>
      </div>

      <div className="about-carousel__meta">
        {/* No live region here: autoplay would otherwise announce
            every caption change unprompted. */}
        <div className="about-carousel__caption-wrap">
          <AnimatePresence mode="wait">
            {active.caption ? (
              <motion.p
                key={`caption-${index}`}
                className="about-carousel__caption"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={captionTransition}
              >
                {active.caption}
              </motion.p>
            ) : null}
          </AnimatePresence>
        </div>

        <div className="about-carousel__dots" role="group" aria-label="Choose photo">
          {PHOTOS.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-current={i === index ? "true" : undefined}
              aria-label={`Photo ${i + 1} of ${PHOTOS.length}`}
              className={`about-carousel__dot${i === index ? " about-carousel__dot--active" : ""}`}
              onClick={() => goTo(i)}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default AboutCarousel;
