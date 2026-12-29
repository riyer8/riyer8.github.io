"use client";

import React from "react";
import "./NoteBox.css";

const NoteBox = ({
  id,
  text,
  bgColorLight,
  bgColorDark,
  categoryTitle,
  theme,
  onOpen,
  onCopyLink,
  isExpandable = true,
  isActive,
  isHighlighted,
}) => {
  const backgroundColor = theme.isDarkMode ? bgColorDark : bgColorLight;
  const textColor = theme.isDarkMode ? "#fff" : "#000";

  const handleKeyDown = (event) => {
    if (!isExpandable) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onOpen();
    }
  };

  const handleCopyLink = (event) => {
    event.preventDefault();
    event.stopPropagation();
    onCopyLink?.(id);
  };

  return (
    <div
      id={id}
      role={isExpandable ? "button" : undefined}
      tabIndex={isExpandable ? 0 : undefined}
      className={`note-box ${theme.isDarkMode ? "dark-mode" : ""} ${
        isActive ? "note-box--active" : ""
      } ${isHighlighted ? "note-box--flash" : ""} ${
        isExpandable ? "" : "note-box--static"
      }`}
      style={{ background: backgroundColor, color: textColor }}
      onClick={isExpandable ? onOpen : undefined}
      onKeyDown={isExpandable ? handleKeyDown : undefined}
      aria-label={isExpandable ? `Open note: ${text}` : undefined}
    >
      {id ? (
        <a
          href={`#${id}`}
          className="note-box__anchor"
          aria-label={`Copy link to ${text}`}
          onClick={handleCopyLink}
        >
          #
        </a>
      ) : null}
      {text}
      {!isActive && (
        <div className="note-tooltip" aria-hidden="true">
          {categoryTitle}
        </div>
      )}
    </div>
  );
};

export default NoteBox;
