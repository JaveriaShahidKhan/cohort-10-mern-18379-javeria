import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Alert from "../components/Alert";
import ConfirmDialog from "../components/ConfirmDialog";
import Loader from "../components/Loader";
import NoteCard from "../components/NoteCard";
import { useAuth } from "../context/AuthContext";
import { apiErrorMessage } from "../api/axiosInstance";
import { deleteNote, getNotes, setNotePinned } from "../api/notes.api";
import { getFirstName, getGreeting } from "../utils/greeting";
import sortNotes from "../utils/sortNotes";

const TAGLINE = "Here's what's on your mind today.";

export default function Dashboard() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [notes, setNotes] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [flash, setFlash] = useState(location.state?.flash ?? "");
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [pinningId, setPinningId] = useState(null);

  // Clear the flash message from history so a refresh does not show it again.
  useEffect(() => {
    if (!location.state?.flash) return;
    navigate(location.pathname, { replace: true, state: null });
  }, [location.pathname, location.state, navigate]);

  const loadNotes = useCallback(
    async (term, { signal } = {}) => {
      setLoading(true);
      try {
        const list = await getNotes(term);
        if (signal?.cancelled) return;
        setNotes(sortNotes(list));
        setError("");
      } catch (requestError) {
        if (signal?.cancelled) return;
        setError(apiErrorMessage(requestError));
      } finally {
        if (!signal?.cancelled) setLoading(false);
      }
    },
    [],
  );

  // Debounced search: one request ~300ms after typing stops.
  useEffect(() => {
    const signal = { cancelled: false };
    const timer = setTimeout(() => loadNotes(search.trim(), { signal }), search ? 300 : 0);
    return () => {
      signal.cancelled = true;
      clearTimeout(timer);
    };
  }, [search, loadNotes]);

  const isEmpty = useMemo(() => !loading && notes.length === 0, [loading, notes]);

  function requestDelete(note) {
    setPendingDelete(note);
  }

  async function togglePin(note) {
    setPinningId(note.id);
    try {
      const updated = await setNotePinned(note.id, !note.pinned);
      setNotes((current) =>
        sortNotes(current.map((item) => (item.id === updated.id ? { ...item, ...updated } : item))),
      );
      setError("");
    } catch (requestError) {
      setError(apiErrorMessage(requestError));
    } finally {
      setPinningId(null);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;

    setDeleting(true);
    try {
      await deleteNote(pendingDelete.id);
      setNotes((current) => current.filter((note) => note.id !== pendingDelete.id));
      setFlash("Note deleted");
      setPendingDelete(null);
    } catch (requestError) {
      setError(apiErrorMessage(requestError));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <main className="page">
      <header className="page__header">
        <div>
          <h1>
            {getGreeting()}, {getFirstName(user)}!
          </h1>
          <p className="muted">{TAGLINE}</p>
        </div>
        <Link className="btn btn--primary" to="/notes/new">
          New note
        </Link>
      </header>

      <div className="toolbar-search">
        <input
          type="search"
          placeholder="Search title or content"
          aria-label="Search notes"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>

      <Alert tone="success">{flash}</Alert>
      <Alert>{error}</Alert>

      {loading ? <Loader label="Loading your notes..." /> : null}

      {isEmpty && !error ? (
        <section className="card empty">
          <h2>{search ? "No notes match that search" : "No notes yet"}</h2>
          <p className="muted">
            {search
              ? "Try a different word, or clear the search box."
              : "Create your first note to get started."}
          </p>
          {!search ? (
            <Link className="btn btn--primary" to="/notes/new">
              Create your first note
            </Link>
          ) : null}
        </section>
      ) : null}

      {notes.length > 0 ? (
        <div className="notes-grid">
          {notes.map((note) => (
            <NoteCard
              key={note.id}
              note={note}
              onDelete={requestDelete}
              deleting={deleting && pendingDelete?.id === note.id}
              onTogglePin={togglePin}
              pinning={pinningId === note.id}
            />
          ))}
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete this note?"
        message={pendingDelete ? `"${pendingDelete.title}" will be permanently removed.` : ""}
        confirmLabel="Delete note"
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </main>
  );
}
