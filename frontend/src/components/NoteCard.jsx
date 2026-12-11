import { Link } from "react-router-dom";
import formatDate from "../utils/formatDate";
import stripHtml from "../utils/stripHtml";

export default function NoteCard({ note, onDelete, deleting }) {
  const preview = stripHtml(note.content) || "No content yet";
  const isEmpty = preview === "No content yet";

  return (
    <article className="note-card">
      <Link className="note-card__body" to={`/notes/${note.id}`}>
        <h2 className="note-card__title">{note.title}</h2>
        <p className={`note-card__preview${isEmpty ? " note-card__preview--empty" : ""}`}>{preview}</p>
        <time className="note-card__meta" dateTime={note.updatedAt}>
          Updated {formatDate(note.updatedAt)}
        </time>
      </Link>

      <button
        type="button"
        className="btn btn--ghost note-card__delete"
        onClick={() => onDelete(note)}
        disabled={deleting}
      >
        {deleting ? "Deleting..." : "Delete"}
      </button>
    </article>
  );
}
