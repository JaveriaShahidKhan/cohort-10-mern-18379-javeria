import { Link } from "react-router-dom";
import formatDate from "../utils/formatDate";
import stripHtml from "../utils/stripHtml";

export default function NoteCard({ note, onDelete, deleting, onTogglePin, pinning }) {
  const preview = stripHtml(note.content) || "No content yet";
  const isEmpty = preview === "No content yet";

  return (
    <article className={`note-card${note.pinned ? " note-card--pinned" : ""}`}>
      <Link className="note-card__body" to={`/notes/${note.id}`}>
        <div className="note-card__heading">
          <h2 className="note-card__title">{note.title}</h2>
          {note.pinned ? <span className="note-card__badge">Pinned</span> : null}
        </div>
        <p className={`note-card__preview${isEmpty ? " note-card__preview--empty" : ""}`}>{preview}</p>
        <time className="note-card__meta" dateTime={note.updatedAt}>
          Updated {formatDate(note.updatedAt)}
        </time>
      </Link>

      <div className="note-card__actions">
        <button
          type="button"
          className={`btn btn--ghost note-card__pin${note.pinned ? " note-card__pin--active" : ""}`}
          onClick={() => onTogglePin(note)}
          disabled={pinning}
          aria-pressed={Boolean(note.pinned)}
        >
          {pinning ? "Saving..." : note.pinned ? "Unpin" : "Pin"}
        </button>
        <button
          type="button"
          className="btn btn--ghost note-card__delete"
          onClick={() => onDelete(note)}
          disabled={deleting}
        >
          {deleting ? "Deleting..." : "Delete"}
        </button>
      </div>
    </article>
  );
}
