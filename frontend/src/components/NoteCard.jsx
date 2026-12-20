import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Ellipsis, Pencil, Pin, Star, Trash2, Clock3 } from "lucide-react";
import formatDate from "../utils/formatDate";
import stripHtml from "../utils/stripHtml";

const DEFAULT_CATEGORY = "Personal";

export default function NoteCard({
  note,
  onDelete,
  deleting = false,
  onTogglePin,
  pinning = false,
  onToggleFavorite,
  favoriting = false,
  view = "grid",
  selectable = false,
  selected = false,
  onSelect,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const triggerRef = useRef(null);
  const menuId = useId();

  const preview = stripHtml(note.content) || "No content yet";
  const isEmpty = preview === "No content yet";
  const category = note.category || DEFAULT_CATEGORY;
  const pinLabel = note.pinned ? "Unpin note" : "Pin note";
  const favoriteLabel = note.isFavorite
    ? `Remove ${note.title} from favorites`
    : `Add ${note.title} to favorites`;
  const editHref = `/notes/${note.id}`;
  const isList = view === "list";

  useEffect(() => {
    if (!menuOpen) return undefined;

    function handlePointerDown(event) {
      if (menuRef.current?.contains(event.target)) return;
      if (triggerRef.current?.contains(event.target)) return;
      setMenuOpen(false);
    }

    function handleKeyDown(event) {
      if (event.key !== "Escape") return;
      setMenuOpen(false);
      triggerRef.current?.focus();
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  // Opening the menu moves focus to its first action for keyboard users.
  useEffect(() => {
    if (!menuOpen) return;
    const firstItem = menuRef.current?.querySelector('[role="menuitem"]');
    firstItem?.focus();
  }, [menuOpen]);

  function handleMenuKeyDown(event) {
    if (!["ArrowDown", "ArrowUp"].includes(event.key)) return;
    const items = Array.from(menuRef.current?.querySelectorAll('[role="menuitem"]') ?? []);
    if (items.length === 0) return;

    event.preventDefault();
    const currentIndex = items.indexOf(document.activeElement);
    const step = event.key === "ArrowDown" ? 1 : -1;
    const nextIndex = (currentIndex + step + items.length) % items.length;
    items[nextIndex]?.focus();
  }

  function handleTogglePin() {
    setMenuOpen(false);
    onTogglePin?.(note);
  }

  function handleToggleFavorite() {
    setMenuOpen(false);
    if (favoriting) return;
    onToggleFavorite?.(note);
  }

  function handleDelete() {
    setMenuOpen(false);
    onDelete?.(note);
  }

  return (
    <article
      className={`note-card${isList ? " note-card--list" : ""}${note.pinned ? " note-card--pinned" : ""}${
        selectable ? " note-card--selectable" : ""
      }${selected ? " note-card--selected" : ""}`}
    >
      <span className="note-card__category">{category}</span>

      <div className="note-card__controls">
        {selectable ? (
          <label className="note-card__select" title={`Select ${note.title}`}>
            <input
              type="checkbox"
              className="note-card__checkbox"
              checked={selected}
              onChange={() => onSelect?.(note.id)}
              aria-label={`Select ${note.title}`}
            />
          </label>
        ) : null}

        <button
          type="button"
          className={`note-card__pin${note.pinned ? " note-card__pin--active" : ""}`}
          onClick={() => onTogglePin(note)}
          disabled={pinning}
          aria-pressed={Boolean(note.pinned)}
          aria-label={pinLabel}
          title={pinLabel}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M12 17v5" />
            <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
          </svg>
        </button>

        <button
          type="button"
          className={`note-card__favorite${note.isFavorite ? " note-card__favorite--active" : ""}`}
          onClick={handleToggleFavorite}
          disabled={favoriting}
          aria-pressed={Boolean(note.isFavorite)}
          aria-label={favoriteLabel}
          title={favoriteLabel}
        >
          <Star
            size={17}
            aria-hidden="true"
            fill={note.isFavorite ? "currentColor" : "none"}
          />
        </button>

        <div className="note-card__menu-wrap">
          <button
            ref={triggerRef}
            type="button"
            className="note-card__menu-trigger"
            aria-label={`More actions for ${note.title}`}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-controls={menuId}
            title="More actions"
            onClick={() => setMenuOpen((open) => !open)}
          >
            <Ellipsis size={18} aria-hidden="true" />
          </button>

          {menuOpen ? (
            <div
              ref={menuRef}
              id={menuId}
              className="note-card__menu"
              role="menu"
              aria-label={`Actions for ${note.title}`}
              onKeyDown={handleMenuKeyDown}
            >
              <Link
                role="menuitem"
                className="note-card__menu-item"
                to={editHref}
                onClick={() => setMenuOpen(false)}
              >
                <Pencil size={15} aria-hidden="true" />
                Edit note
              </Link>
              <button
                type="button"
                role="menuitem"
                className="note-card__menu-item"
                onClick={handleTogglePin}
                disabled={pinning}
              >
                <Pin size={15} aria-hidden="true" />
                {pinLabel}
              </button>
              <button
                type="button"
                role="menuitem"
                className="note-card__menu-item"
                onClick={handleToggleFavorite}
                disabled={favoriting}
              >
                <Star
                  size={15}
                  aria-hidden="true"
                  fill={note.isFavorite ? "currentColor" : "none"}
                />
                {note.isFavorite ? "Remove from favorites" : "Add to favorites"}
              </button>
              <button
                type="button"
                role="menuitem"
                className="note-card__menu-item note-card__menu-item--danger"
                onClick={handleDelete}
                disabled={deleting}
              >
                <Trash2 size={15} aria-hidden="true" />
                Delete note
              </button>
            </div>
          ) : null}
        </div>
      </div>

      <Link className="note-card__body" to={editHref}>
        <h2 className="note-card__title">{note.title}</h2>
        <p className={`note-card__preview${isEmpty ? " note-card__preview--empty" : ""}`}>{preview}</p>
      </Link>

      <footer className="note-card__footer">
        {note.lastViewedAt ? (
          <time className="note-card__meta" dateTime={note.lastViewedAt}>
            <Clock3 size={13} aria-hidden="true" />
            Last viewed {formatDate(note.lastViewedAt)}
          </time>
        ) : (
          <time className="note-card__meta" dateTime={note.updatedAt}>
            Updated {formatDate(note.updatedAt)}
          </time>
        )}
        <div className="note-card__actions">
          <Link className="note-card__action note-card__edit" to={editHref} title={`Edit ${note.title}`}>
            <Pencil size={14} aria-hidden="true" />
            Edit
          </Link>
          <button
            type="button"
            className="note-card__action note-card__delete"
            onClick={() => onDelete?.(note)}
            disabled={deleting}
            title={`Delete ${note.title}`}
          >
            <Trash2 size={14} aria-hidden="true" />
            {deleting ? "Deleting..." : "Delete"}
          </button>
        </div>
      </footer>
    </article>
  );
}
