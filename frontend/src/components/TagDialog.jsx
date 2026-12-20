import { useEffect, useId, useRef, useState } from "react";

const MAX_TAG_LENGTH = 40;

// Accessible create/rename dialog. Mirrors ConfirmDialog's focus handling so
// keyboard users stay inside the dialog and return to the trigger on close.
export default function TagDialog({
  open,
  mode = "create",
  initialName = "",
  busy = false,
  error = "",
  onClose,
  onSubmit,
}) {
  const [name, setName] = useState(initialName);
  const [localError, setLocalError] = useState("");
  const panelRef = useRef(null);
  const inputRef = useRef(null);
  const previousFocusRef = useRef(null);
  const titleId = useId();
  const inputId = useId();
  const errorId = useId();
  const isRename = mode === "rename";

  useEffect(() => {
    if (!open) return undefined;
    setName(initialName);
    setLocalError("");
    previousFocusRef.current = document.activeElement;
    const timer = setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 0);
    return () => {
      clearTimeout(timer);
      const previous = previousFocusRef.current;
      if (previous && typeof previous.focus === "function") previous.focus();
    };
  }, [open, initialName]);

  useEffect(() => {
    if (!open) return undefined;

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        if (!busy) {
          event.preventDefault();
          onClose();
        }
        return;
      }
      if (event.key !== "Tab") return;

      const panel = panelRef.current;
      if (!panel) return;
      const focusable = Array.from(
        panel.querySelectorAll(
          'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (focusable.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey) {
        if (document.activeElement === first || !panel.contains(document.activeElement)) {
          event.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !panel.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, busy, onClose]);

  if (!open) return null;

  function handleSubmit(event) {
    event.preventDefault();
    if (busy) return;
    const cleaned = name.replace(/\s+/g, " ").trim();
    if (!cleaned) {
      setLocalError("Enter a tag name");
      inputRef.current?.focus();
      return;
    }
    if (cleaned.length > MAX_TAG_LENGTH) {
      setLocalError(`Keep the tag name to ${MAX_TAG_LENGTH} characters or fewer`);
      inputRef.current?.focus();
      return;
    }
    setLocalError("");
    onSubmit?.(cleaned);
  }

  const shownError = localError || error;
  const title = isRename ? "Rename tag" : "New tag";
  const submitLabel = isRename ? "Save changes" : "Create tag";

  return (
    <div
      className="modal"
      role="presentation"
      onClick={() => {
        if (!busy) onClose();
      }}
    >
      <div
        ref={panelRef}
        className="modal__panel card modal__panel--form"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id={titleId} className="tag-dialog__title">
          {title}
        </h2>
        <form className="tag-dialog__form" onSubmit={handleSubmit} noValidate>
          <label htmlFor={inputId}>Tag name</label>
          <input
            ref={inputRef}
            id={inputId}
            type="text"
            value={name}
            maxLength={MAX_TAG_LENGTH}
            placeholder="e.g. Research"
            autoComplete="off"
            disabled={busy}
            aria-invalid={Boolean(shownError)}
            aria-describedby={shownError ? errorId : undefined}
            onChange={(event) => {
              setName(event.target.value);
              setLocalError("");
            }}
          />
          {shownError ? (
            <p id={errorId} className="field-error" role="alert">
              {shownError}
            </p>
          ) : null}
          <p className="tag-dialog__hint muted">
            Capitalization and extra spaces are matched so duplicates stay blocked.
          </p>
          <div className="modal__actions">
            <button type="button" className="btn btn--ghost" onClick={onClose} disabled={busy}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary" disabled={busy}>
              {busy ? "Working..." : submitLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
