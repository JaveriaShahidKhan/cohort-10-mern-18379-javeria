import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Alert from "../components/Alert";
import ConfirmDialog from "../components/ConfirmDialog";
import Loader from "../components/Loader";
import Logo from "../components/Logo";
import NoteCard from "../components/NoteCard";
import { useAuth } from "../context/AuthContext";
import { apiErrorMessage } from "../api/axiosInstance";
import { getNotes, getNotesStats, setNoteArchived, setNoteFavorite, setNotePinned, trashNote } from "../api/notes.api";
import { getFirstName, getGreeting } from "../utils/greeting";
import sortNotes from "../utils/sortNotes";
import { CATEGORIES } from "../constants/categories";

const TAGLINE = "Here's what's on your mind today.";
const FLASH_DURATION_MS = 4000;
const STAT_CARDS = [
  { key: "total", label: "Total Notes" },
  { key: "pinned", label: "Pinned" },
  { key: "thisWeek", label: "This Week" },
];
const CATEGORY_FILTERS = [{ label: "All", value: "" }, ...CATEGORIES.map((name) => ({ label: name, value: name }))];

export default function Dashboard() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [notes, setNotes] = useState([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [error, setError] = useState("");
  const [flash, setFlash] = useState(location.state?.flash ?? "");
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [pinningId, setPinningId] = useState(null);
  const [archivingId, setArchivingId] = useState(null);
  const [favoritePendingIds, setFavoritePendingIds] = useState(() => new Set());
  const [stats, setStats] = useState(null);
  const [statsError, setStatsError] = useState(false);
  const loadedOnceRef = useRef(false);

  // Clear the flash message from history so a refresh does not show it again.
  useEffect(() => {
    if (!location.state?.flash) return;
    navigate(location.pathname, { replace: true, state: null });
  }, [location.pathname, location.state, navigate]);

  // Success messages (saved, deleted) are useful for a moment, then get out of
  // the way so they do not linger on the dashboard for the rest of the visit.
  useEffect(() => {
    if (!flash) return undefined;
    const timer = setTimeout(() => setFlash(""), FLASH_DURATION_MS);
    return () => clearTimeout(timer);
  }, [flash]);

  const loadNotes = useCallback(
    async (term, activeCategory, { signal, first = false } = {}) => {
      if (first) setLoading(true);
      else setRefreshing(true);
      setError("");

      try {
        const list = await getNotes(term, activeCategory);
        if (signal?.cancelled) return;
        setNotes(sortNotes(list));
      } catch (requestError) {
        if (signal?.cancelled) return;
        // Never leave results from the previous query on screen next to an error.
        setNotes([]);
        setError(apiErrorMessage(requestError));
      } finally {
        if (!signal?.cancelled) {
          loadedOnceRef.current = true;
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [],
  );

  // Debounced search: one request ~300ms after typing stops. Changing the
  // category chip reloads immediately. Later requests keep the current cards on
  // screen and show a quiet status line instead of swapping in a full loader.
  useEffect(() => {
    const signal = { cancelled: false };
    const trimmed = search.trim();
    const first = !loadedOnceRef.current;
    const timer = setTimeout(
      () => loadNotes(trimmed, category, { signal, first }),
      trimmed ? 300 : 0,
    );
    return () => {
      signal.cancelled = true;
      clearTimeout(timer);
    };
  }, [search, category, reloadKey, loadNotes]);

  // Stats come from their own endpoint (the note list is search-filtered), so
  // they are loaded on mount and refreshed after a delete or pin toggle.
  const loadStats = useCallback(async () => {
    try {
      const nextStats = await getNotesStats();
      setStats(nextStats);
      setStatsError(false);
    } catch {
      setStats(null);
      setStatsError(true);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const isEmpty = useMemo(() => !loading && !refreshing && notes.length === 0, [loading, refreshing, notes]);
  const hasSearch = Boolean(search.trim());
  const newNoteTo = category ? `/notes/new?category=${encodeURIComponent(category)}` : "/notes/new";

  let emptyTitle = "No notes yet";
  let emptyMessage = "Create your first note to get started.";
  if (hasSearch && category) {
    emptyTitle = `No ${category} notes match that search`;
    emptyMessage = `Try a different word, clear the search, or create a new note in ${category}.`;
  } else if (hasSearch) {
    emptyTitle = "No notes match that search";
    emptyMessage = "Try a different word, or clear the search box.";
  } else if (category) {
    emptyTitle = `No notes in ${category}`;
    emptyMessage = "Pick another category, or create a note in this one.";
  }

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
      loadStats();
    } catch (requestError) {
      setError(apiErrorMessage(requestError));
    } finally {
      setPinningId(null);
    }
  }

  async function toggleFavorite(note) {
    if (favoritePendingIds.has(note.id)) return;

    const nextFavorite = !note.isFavorite;
    setFavoritePendingIds((current) => new Set(current).add(note.id));
    setNotes((current) =>
      current.map((item) => (item.id === note.id ? { ...item, isFavorite: nextFavorite } : item)),
    );

    try {
      const updated = await setNoteFavorite(note.id, nextFavorite);
      setNotes((current) =>
        current.map((item) =>
          item.id === note.id
            ? { ...item, ...updated, isFavorite: Boolean(updated.isFavorite) }
            : item,
        ),
      );
      setError("");
    } catch (requestError) {
      setNotes((current) =>
        current.map((item) =>
          item.id === note.id ? { ...item, isFavorite: Boolean(note.isFavorite) } : item,
        ),
      );
      setError(apiErrorMessage(requestError));
    } finally {
      setFavoritePendingIds((current) => {
        const next = new Set(current);
        next.delete(note.id);
        return next;
      });
    }
  }

  async function archiveNote(note) {
    if (archivingId === note.id) return;
    setArchivingId(note.id);
    try {
      await setNoteArchived(note.id, true);
      setNotes((current) => current.filter((item) => item.id !== note.id));
      setFlash("Note archived");
      loadStats();
    } catch (requestError) {
      if (requestError?.response?.status === 404) {
        setNotes((current) => current.filter((item) => item.id !== note.id));
        setFlash("That note no longer exists");
      } else {
        setError(apiErrorMessage(requestError));
      }
    } finally {
      setArchivingId(null);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;

    setDeleting(true);
    try {
      await trashNote(pendingDelete.id);
      setNotes((current) => current.filter((note) => note.id !== pendingDelete.id));
      setFlash("Moved to Trash");
      setPendingDelete(null);
      loadStats();
    } catch (requestError) {
      if (requestError?.response?.status === 404) {
        setNotes((current) => current.filter((note) => note.id !== pendingDelete.id));
        setFlash("That note no longer exists");
        setPendingDelete(null);
      } else {
        setError(apiErrorMessage(requestError));
      }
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
        <Link className="btn btn--accent" to={newNoteTo}>
          New note
        </Link>
      </header>

      {statsError ? (
        <section className="card stats-error" aria-label="Note statistics">
          <p className="muted">Could not load your note statistics.</p>
          <button
            type="button"
            className="btn btn--ghost"
            aria-label="Try again loading statistics"
            onClick={() => loadStats()}
          >
            Try again
          </button>
        </section>
      ) : (
        <section className="stats-grid" aria-label="Note statistics">
          {STAT_CARDS.map(({ key, label }) => (
            <article className="stat-card" key={key}>
              <p className="stat-card__label">{label}</p>
              <p className="stat-card__value">{stats ? stats[key] : "–"}</p>
            </article>
          ))}
        </section>
      )}

      <div className="filter-chips" role="group" aria-label="Filter by category">
        {CATEGORY_FILTERS.map((filter) => (
          <button
            key={filter.label}
            type="button"
            className={`chip${category === filter.value ? " chip--active" : ""}`}
            aria-pressed={category === filter.value}
            onClick={() => setCategory(filter.value)}
          >
            {filter.label}
          </button>
        ))}
      </div>

      <div className="toolbar-search">
        <div className="toolbar-search__row">
          <input
            type="search"
            placeholder="Search title or content"
            aria-label="Search notes"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          {search ? (
            <button type="button" className="btn btn--ghost" onClick={() => setSearch("")}>
              Clear search
            </button>
          ) : null}
        </div>
        <span className="toolbar-search__status muted" role="status" aria-live="polite">
          {refreshing ? "Updating results..." : ""}
        </span>
      </div>

      <Alert tone="success">{flash}</Alert>
      <Alert>{error}</Alert>
      {error ? (
        <div className="error-actions">
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => setReloadKey((key) => key + 1)}
          >
            Try again
          </button>
        </div>
      ) : null}

      {loading && !error ? <Loader label="Loading your notes..." /> : null}

      {isEmpty && !error ? (
        <section className="card empty">
          <Logo variant="icon" size={56} className="empty__logo" />
          <h2>{emptyTitle}</h2>
          <p className="muted">{emptyMessage}</p>
          <div className="empty__actions">
            <Link className="btn btn--primary" to={newNoteTo}>
              New note
            </Link>
            {search ? (
              <button type="button" className="btn btn--ghost" onClick={() => setSearch("")}>
                Clear search
              </button>
            ) : null}
          </div>
        </section>
      ) : null}

      {notes.length > 0 ? (
        <div className="notes-grid" aria-busy={refreshing}>
          {notes.map((note) => (
            <NoteCard
              key={note.id}
              note={note}
              onDelete={requestDelete}
              deleting={deleting && pendingDelete?.id === note.id}
              onTogglePin={togglePin}
              pinning={pinningId === note.id}
              onToggleFavorite={toggleFavorite}
              favoriting={favoritePendingIds.has(note.id)}
              onArchive={archiveNote}
              archiving={archivingId === note.id}
            />
          ))}
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Move this note to Trash?"
        message={pendingDelete ? `"${pendingDelete.title}" will be moved to Trash. You can restore it later.` : ""}
        confirmLabel="Move to Trash"
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </main>
  );
}
