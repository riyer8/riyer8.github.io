import NoteModalShell from "../../../components/NoteModal/NoteModalShell";
import "./PrincipleModal.css";

// Source text stays as written, except a URL or bare domain in it
// (e.g. "Alana Goyal (alanagoyal.com) principles") becomes a real
// anchor, with the site's usual safe external-link attributes.
const SOURCE_LINK_PATTERN =
  /(https?:\/\/[^\s)]+|(?:[a-z0-9-]+\.)+(?:com|org|net|io|co|ai|dev|me)(?:\/[^\s)]*)?)/gi;

const renderSource = (source) =>
  source.split(SOURCE_LINK_PATTERN).map((part, index) => {
    if (!part) return null;
    const isLink =
      /^https?:\/\//i.test(part) ||
      /^(?:[a-z0-9-]+\.)+(?:com|org|net|io|co|ai|dev|me)(?:\/[^\s)]*)?$/i.test(
        part,
      );
    if (!isLink) return <span key={index}>{part}</span>;
    const trailing = part.match(/[.,;]+$/)?.[0] ?? "";
    const urlText = trailing ? part.slice(0, -trailing.length) : part;
    const href = /^https?:\/\//i.test(urlText)
      ? urlText
      : `https://${urlText}`;
    return (
      <span key={index}>
        <a href={href} target="_blank" rel="noopener noreferrer">
          {urlText}
        </a>
        {trailing}
      </span>
    );
  });

const PrincipleModal = ({
  principle,
  categoryTitle,
  animationKey,
  direction = 0,
  onClose,
  onPrevious,
  onNext,
  hasPrevious,
  hasNext,
  theme,
}) => {
  const cardTint = theme.isDarkMode
    ? principle?.colorDark
    : principle?.colorLight;

  const hasBody = Boolean(principle?.body?.trim());
  const hasSource = Boolean(principle?.source?.trim());

  const cardClassName = [
    !hasBody && !hasSource && "principle-modal__card--compact",
    !hasBody && hasSource && "principle-modal__card--title-source",
  ]
    .filter(Boolean)
    .join(" ");

  const themeVars = {
    "--nm-text": theme.colors.text,
    "--nm-muted": theme.colors.textSecondary,
    "--nm-accent": theme.colors.accent,
    "--nm-accent-secondary": theme.colors.accentSecondary,
    "--nm-border": theme.colors.border,
    "--nm-tint": cardTint || theme.colors.backgroundAccentPrimary,
    "--nm-surface": theme.isDarkMode
      ? "rgba(26, 28, 32, 0.97)"
      : "rgba(255, 255, 255, 0.98)",
    "--nm-panel-width": "26.5rem",
    "--nm-panel-width-mobile": "22.5rem",
  };

  return (
    <NoteModalShell
      isOpen={Boolean(principle)}
      contentKey={`principle-${animationKey}`}
      titleId="principle-modal-title"
      labels={{
        backdrop: "Close note",
        close: "Close",
        previous: "Previous note",
        next: "Next note",
      }}
      themeVars={themeVars}
      panelClassName="note-modal__panel--fixed-height principle-modal__panel"
      cardClassName={cardClassName}
      closeVariant="panel"
      direction={direction}
      onClose={onClose}
      onPrevious={onPrevious}
      onNext={onNext}
      hasPrevious={hasPrevious}
      hasNext={hasNext}
    >
      <header className="principle-modal__header">
        <p className="principle-modal__category">{categoryTitle}</p>
        <h2 id="principle-modal-title" className="principle-modal__title">
          {principle?.principle}
        </h2>
      </header>

      <div className="principle-modal__main">
        {hasBody ? (
          <div className="note-modal__body-section">
            <div
              className="note-modal__body-wrap"
              style={{ "--nm-body-tint-mix": "14%" }}
            >
              <div className="note-modal__body">{principle.body}</div>
            </div>
          </div>
        ) : null}
      </div>

      {principle?.source?.trim() ? (
        <footer className="principle-modal__footer">
          <span className="principle-modal__source-label">Source</span>
          <p className="principle-modal__source">
            {renderSource(principle.source)}
          </p>
        </footer>
      ) : null}
    </NoteModalShell>
  );
};

export default PrincipleModal;
