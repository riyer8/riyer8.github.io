"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { useTheme } from "@/components/theme/ThemeContext";
import { useSiteToast } from "@/components/SiteToast";
import NoteBox from "./NoteBox";
import PrincipleModal from "./PrincipleModal";
import personal from "./personal.json";
import ariana from "./ariana.json";
import products from "./products.json";
import { slugifyPrinciple } from "./noteIds";
import { useCarouselModal } from "./useCarouselModal";
import "./NotesSection.css";

const NOTES_CONFIG = [personal, ariana, products];

const NotesSection = () => {
  const { theme } = useTheme();
  const prefersReducedMotion = useReducedMotion();
  const { showToast } = useSiteToast();
  const [highlightedId, setHighlightedId] = useState(null);
  // Hash this component set itself after a failed copy; the CRA
  // router did not react to that assignment, so neither do we.
  const selfSetHashRef = useRef(null);

  const allNotes = useMemo(() => {
    const loaded = [];
    for (const { title, colorLight, colorDark, principles } of NOTES_CONFIG) {
      principles.forEach((entry) => {
        loaded.push({
          principle: entry.principle,
          body: entry.body ?? "",
          source: entry.source,
          categoryTitle: title,
          colorLight,
          colorDark,
        });
      });
    }
    return loaded.map((item, index) => ({
      ...item,
      id: slugifyPrinciple(item.principle, index),
    }));
  }, []);

  const {
    selectedIndex,
    direction,
    openAt,
    close,
    goPrevious,
    goNext,
    hasPrevious,
    hasNext,
  } = useCarouselModal(allNotes.length);

  const selected = selectedIndex != null ? allNotes[selectedIndex] : null;

  // CRA read the hash from react-router's useLocation(); Next has no
  // hash in its router state, so read window.location directly on
  // mount (inbound deep link) and on hashchange (back/forward).
  useEffect(() => {
    let timer;
    const handleHash = () => {
      const rawHash = window.location.hash || "";
      if (selfSetHashRef.current === rawHash) {
        selfSetHashRef.current = null;
        return;
      }
      const id = decodeURIComponent(rawHash.replace(/^#/, ""));
      if (!id) return;
      const exists = allNotes.some((note) => note.id === id);
      if (!exists) return;
      const el = document.getElementById(id);
      if (!el) return;
      el.scrollIntoView({
        behavior: prefersReducedMotion ? "auto" : "smooth",
        block: "center",
      });
      setHighlightedId(id);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setHighlightedId(null), 1400);
    };
    handleHash();
    window.addEventListener("hashchange", handleHash);
    return () => {
      window.removeEventListener("hashchange", handleHash);
      window.clearTimeout(timer);
    };
  }, [allNotes, prefersReducedMotion]);

  const copyNoteLink = async (id) => {
    const url = `${window.location.origin}${window.location.pathname}#${id}`;
    try {
      await navigator.clipboard.writeText(url);
      if (window.location.hash !== `#${id}`) {
        window.history.replaceState(null, "", `#${id}`);
      }
      showToast("link copied!");
    } catch {
      selfSetHashRef.current = `#${id}`;
      window.location.hash = id;
      showToast("link is in the address bar!");
    }
  };

  return (
    <div
      className="notes-section"
      style={{
        color: theme.colors.text,
      }}
    >
      <h2 className="notes-section__title" style={{ color: theme.colors.text }}>
        Things I keep coming back to
      </h2>
      <p className="notes-section__hint">tap to open</p>

      <div className="notes-section__grid">
        {allNotes.map((item, index) => (
          <NoteBox
            key={item.id}
            id={item.id}
            text={item.principle}
            categoryTitle={item.categoryTitle}
            bgColorLight={item.colorLight}
            bgColorDark={item.colorDark}
            theme={theme}
            isActive={selectedIndex === index}
            isExpandable={Boolean(item.body?.trim() || item.source?.trim())}
            isHighlighted={highlightedId === item.id}
            onOpen={() => openAt(index)}
            onCopyLink={copyNoteLink}
          />
        ))}
      </div>

      <PrincipleModal
        principle={selected}
        categoryTitle={selected?.categoryTitle}
        animationKey={selectedIndex}
        direction={direction}
        onClose={close}
        onPrevious={goPrevious}
        onNext={goNext}
        hasPrevious={hasPrevious}
        hasNext={hasNext}
        theme={theme}
      />
    </div>
  );
};

export default NotesSection;
