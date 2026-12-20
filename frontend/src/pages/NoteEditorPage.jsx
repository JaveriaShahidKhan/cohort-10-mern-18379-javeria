import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import Alert from "../components/Alert";
import Loader from "../components/Loader";
import NoteEditor from "../components/NoteEditor";
import { apiErrorMessage } from "../api/axiosInstance";
import { createNote, getNote, recordNoteViewOnce, updateNote } from "../api/notes.api";
import { CATEGORIES, DEFAULT_CATEGORY } from "../constants/categories";

export default function NoteEditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isNew = !id;

  // The dashboard can link to /notes/new?category=Work so the chip the visitor
  // already picked carries over. Unknown values fall back to the default.
  const requestedCategory = searchParams.get("category");
  const initialCategory =
    isNew && CATEGORIES.includes(requestedCategory) ? requestedCategory : DEFAULT_CATEGORY;

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [category, setCategory] = useState(initialCategory);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");

  const handleContentChange = useCallback((html) => setContent(html), []);

  const loadNote = useCallback(
    async ({ signal } = {}) => {
      if (isNew) return;

      setLoading(true);
      setLoadError("");

      try {
        const note = await getNote(id);
        if (signal?.cancelled) return;
        setTitle(note.title);
        setContent(note.content || "");
        setCategory(note.category || DEFAULT_CATEGORY);
        setError("");
        // Record the open once per view; tracking failures must never stop the
        // editor from working (the note may have just been deleted elsewhere).
        recordNoteViewOnce(id).catch(() => {});
      } catch (requestError) {
        if (!signal?.cancelled) setLoadError(apiErrorMessage(requestError));
      } finally {
        if (!signal?.cancelled) setLoading(false);
      }
    },
    [id, isNew],
  );

  useEffect(() => {
    if (isNew) return undefined;

    const signal = { cancelled: false };
    loadNote({ signal });
    return () => {
      signal.cancelled = true;
    };
  }, [isNew, loadNote]);

  async function handleSubmit(event) {
    event.preventDefault();

    if (!title.trim()) {
      setError("Give the note a title before saving");
      return;
    }

    setError("");
    setSaving(true);
    try {
      if (isNew) {
        await createNote({ title: title.trim(), content, category });
      } else {
        await updateNote(id, { title: title.trim(), content, category });
      }
      navigate("/", { replace: true, state: { flash: isNew ? "Note created" : "Note saved" } });
    } catch (requestError) {
      setError(apiErrorMessage(requestError));
      setSaving(false);
    }
  }

  const pageHeader = (
    <header className="page__header">
      <div>
        <p className="muted">
          <Link className="back-link" to="/">
            &larr; Back to your notes
          </Link>
        </p>
        <h1>{isNew ? "New note" : "Edit note"}</h1>
      </div>
    </header>
  );

  if (loading) {
    return (
      <main className="page">
        {pageHeader}
        <Loader label="Loading the note..." />
      </main>
    );
  }

  // A note that could not be loaded must never turn into an empty editable form:
  // saving that form would either overwrite the real note or repeat the failure.
  if (loadError) {
    return (
      <main className="page">
        {pageHeader}
        <section className="card card__body">
          <Alert>{loadError}</Alert>
          <div className="page__actions">
            <button type="button" className="btn btn--primary" onClick={() => loadNote()}>
              Try again
            </button>
            <Link className="btn btn--ghost" to="/">
              Back to your notes
            </Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="page">
      {pageHeader}

      <form className="card card__body" onSubmit={handleSubmit}>
        <label htmlFor="title">Title</label>
        <input
          id="title"
          type="text"
          value={title}
          maxLength={200}
          placeholder="A short title"
          onChange={(event) => setTitle(event.target.value)}
          disabled={saving}
        />

        <label htmlFor="category">Category</label>
        <select
          id="category"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          disabled={saving}
        >
          {CATEGORIES.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>

        <label id="content-editor-label">Content</label>
        <NoteEditor value={content} onChange={handleContentChange} disabled={saving} />

        <Alert>{error}</Alert>

        <div className="page__actions">
          <button type="submit" className="btn btn--primary" disabled={saving}>
            {saving ? "Saving..." : "Save note"}
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => navigate("/")}
            disabled={saving}
          >
            Cancel
          </button>
        </div>
      </form>
    </main>
  );
}
