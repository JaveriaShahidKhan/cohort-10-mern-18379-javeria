import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Alert from "../components/Alert";
import Loader from "../components/Loader";
import NoteEditor from "../components/NoteEditor";
import { apiErrorMessage } from "../api/axiosInstance";
import { createNote, getNote, updateNote } from "../api/notes.api";
import { CATEGORIES, DEFAULT_CATEGORY } from "../constants/categories";

export default function NoteEditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isNew = !id;

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [category, setCategory] = useState(DEFAULT_CATEGORY);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleContentChange = useCallback((html) => setContent(html), []);

  useEffect(() => {
    if (isNew) return undefined;

    let cancelled = false;
    setLoading(true);

    getNote(id)
      .then((note) => {
        if (cancelled) return;
        setTitle(note.title);
        setContent(note.content || "");
        setCategory(note.category || DEFAULT_CATEGORY);
        setError("");
      })
      .catch((requestError) => {
        if (!cancelled) setError(apiErrorMessage(requestError));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, isNew]);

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

  if (loading) return <Loader label="Loading the note..." />;

  return (
    <main className="page">
      <header className="page__header">
        <div>
          <p className="muted">
            <Link to="/">&larr; Back to your notes</Link>
          </p>
          <h1>{isNew ? "New note" : "Edit note"}</h1>
        </div>
      </header>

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

        <label htmlFor="content-editor">Content</label>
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
