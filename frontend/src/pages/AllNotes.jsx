import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  LayoutGrid,
  List,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import Alert from "../components/Alert";
import ConfirmDialog from "../components/ConfirmDialog";
import Loader from "../components/Loader";
import NoteCard from "../components/NoteCard";
import { apiErrorMessage } from "../api/axiosInstance";
import { deleteNote, getNotes, setNotePinned } from "../api/notes.api";
import { CATEGORIES } from "../constants/categories";
import { sortNotesBy } from "../utils/sortNotes";
import stripHtml from "../utils/stripHtml";

const VIEW_STORAGE_KEY = "notes.all.view";
const VIEW_OPTIONS = ["grid", "list"];
const FLASH_DURATION_MS = 4000;

const CATEGORY_FILTERS = [{ label: "All", value: "" }, ...CATEGORIES.map((name) => ({ label: name, value: name }))];

const SORT_OPTIONS = [
  { value: "updated", label: "Recently Updated" },
  { value: "created", label: "Recently Created" },
  { value: "oldest", label: "Oldest First" },
  { value: "alpha", label: "Alphabetical A–Z" },
];

function readStoredView() {
  try {
    const saved = localStorage.getItem(VIEW_STORAGE_KEY);
    return VIEW_OPTIONS.includes(saved) ? saved : "grid";
  } catch {
    return "grid";
  }
}

function persistView(view) {
  try {
    localStorage.setItem(VIEW_STORAGE_KEY, view);
  } catch {
    // Storage can be unavailable; the chosen view still applies for this visit.
  }
}

export default function AllNotes() {
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [sortBy, setSortBy] = useState("updated");
  const [view, setView] = useState(readStoredView);

  const [flash, setFlash] = useState("");
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [pinningId, setPinningId] = useState(null);

  // Notes are fetched once for this page; search, category, sort and view all
  // run locally on that snapshot so browsing does not trigger extra API calls.
  const loadNotes = useCallback(async ({ signal } = {}) => {
    setLoading(true);
    setLoadError("");

    try {
      const list = await getNotes();
      if (signal?.cancelled) return;
      setNotes(Array.isArray(list) ? list : []);
    } catch (requestError) {
      if (signal?.cancelled) return;
      setNotes([]);
      setLoadError(apiErrorMessage(requestError));
    } finally {
      if (!signal?.cancelled) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const signal = { cancelled: false };
    loadNotes({ signal });
    return () => {
      signal.cancelled = true;
    };
  }, [loadNotes, reloadKey]);

  useEffect(() => {
    persistView(view);
  }, [view]);

  useEffect(() => {
    if (!flash) return undefined;
    const timer = setTimeout(() => setFlash(""), FLASH_DURATION_MS);
    return () => clearTimeout(timer);
  }, [flash]);

  const normalizedSearch = search.trim().toLowerCase();

  const filteredNotes = useMemo(() => {
    const filtered = notes.filter((note) => {
      if (category && note.category !== category) return false;
      if (!normalizedSearch) return true;

      // Match across the title and the full plain-text content, ignoring markup.
      const title = String(note.title ?? "").toLowerCase();
      const content = stripHtml(note.content, Infinity).toLowerCase();
      return title.includes(normalizedSearch) || content.includes(normalizedSearch);
    });

    return sortNotesBy(filtered, sortBy);
  }, [notes, search, category, normalizedSearch, sortBy]);

  const totalCount = notes.length;
  const visibleCount = filteredNotes.length;
  const hasActiveFilters = Boolean(search.trim() || category);
  const newNoteTo = category ? `/notes/new?category=${encodeURIComponent(category)}` : "/notes/new";

  let countLabel = `${totalCount} ${totalCount === 1 ? "note" : "notes"}`;
  if (loading) countLabel = "Loading notes...";
  else if (loadError) countLabel = "Notes unavailable";
  else if (hasActiveFilters) {
    countLabel = `${totalCount} ${totalCount === 1 ? "note" : "notes"} · ${visibleCount} shown`;
  }

  let emptyTitle = "No notes yet";
  let emptyMessage = "Create your first note to get started.";
  if (notes.length > 0) {
    if (search.trim() && category) {
      emptyTitle = `No ${category} notes match that search`;
      emptyMessage = `Try a different word, clear the search, or reset the filters to see all notes.`;
    } else if (search.trim()) {
      emptyTitle = "No notes match that search";
      emptyMessage = "Try a different word, or clear the search to see all your notes.";
    } else if (category) {
      emptyTitle = `No notes in ${category}`;
      emptyMessage = "Pick another category, or create a note in this one.";
    }
  }

  function clearFilters() {
    setSearch("");
    setCategory("");
  }

  async function togglePin(note) {
    setPinningId(note.id);
    setActionError("");
    try {
      const updated = await setNotePinned(note.id, !note.pinned);
      setNotes((current) => current.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)));
    } catch (requestError) {
      setActionError(apiErrorMessage(requestError));
    } finally {
      setPinningId(null);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;

    setDeleting(true);
    setActionError("");
    try {
      await deleteNote(pendingDelete.id);
      setNotes((current) => current.filter((note) => note.id !== pendingDelete.id));
      setFlash("Note deleted");
      setPendingDelete(null);
    } catch (requestError) {
      setActionError(apiErrorMessage(requestError));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <main className="page all-notes">
      <header className="page__header all-notes__header">
        <div>
          <h1>All Notes</h1>
          <p className="muted all-notes__count" aria-live="polite">
            {countLabel}
          </p>
        </div>
        <Link className="btn btn--accent all-notes__new-note" to={newNoteTo}>
          <Plus size={18} aria-hidden="true" />
          New Note
        </Link>
      </header>

      <Alert tone="success">{flash}</Alert>
      <Alert>{actionError}</Alert>

      <section className="all-notes__toolbar" aria-label="Search, filter and sort notes">
        <div className="all-notes__search">
          <Search size={18} className="all-notes__search-icon" aria-hidden="true" />
          <input
            type="search"
            placeholder="Search title or content"
            aria-label="Search notes"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          {search ? (
            <button
              type="button"
              className="all-notes__search-clear"
              aria-label="Clear search"
              onClick={() => setSearch("")}
            >
              <X size={16} aria-hidden="true" />
            </button>
          ) : null}
        </div>

        <div className="all-notes__controls">
          <label className="all-notes__sort" htmlFor="all-notes-sort">
            <SlidersHorizontal size={16} aria-hidden="true" />
            <span>Sort by</span>
          </label>
          <select
            id="all-notes-sort"
            className="all-notes__sort-select"
            value={sortBy}
            onChange={(event) => setSortBy(event.target.value)}
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <div className="view-toggle" role="group" aria-label="Note layout">
            <button
              type="button"
              className={`view-toggle__btn${view === "grid" ? " view-toggle__btn--active" : ""}`}
              aria-label="Grid view"
              aria-pressed={view === "grid"}
              onClick={() => setView("grid")}
            >
              <LayoutGrid size={16} aria-hidden="true" />
              <span>Grid</span>
            </button>
            <button
              type="button"
              className={`view-toggle__btn${view === "list" ? " view-toggle__btn--active" : ""}`}
              aria-label="List view"
              aria-pressed={view === "list"}
              onClick={() => setView("list")}
            >
              <List size={16} aria-hidden="true" />
              <span>List</span>
            </button>
          </div>

          <button
            type="button"
            className="btn btn--ghost all-notes__clear-filters"
            onClick={clearFilters}
            disabled={!hasActiveFilters}
          >
            <RotateCcw size={15} aria-hidden="true" />
            Clear filters
          </button>
        </div>
      </section>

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

      {loading ? <Loader label="Loading your notes..." /> : null}

      {!loading && loadError ? (
        <section className="card empty all-notes__error">
          <h2>Could not load your notes</h2>
          <Alert>{loadError}</Alert>
          <div className="empty__actions">
            <button type="button" className="btn btn--primary" onClick={() => setReloadKey((key) => key + 1)}>
              Try again
            </button>
          </div>
        </section>
      ) : null}

      {!loading && !loadError && visibleCount === 0 ? (
        <section className="card empty all-notes__empty">
          <h2>{emptyTitle}</h2>
          <p className="muted">{emptyMessage}</p>
          <div className="empty__actions">
            {hasActiveFilters ? (
              <button type="button" className="btn btn--ghost" onClick={clearFilters}>
                Clear filters
              </button>
            ) : null}
            <Link className="btn btn--primary" to={newNoteTo}>
              New Note
            </Link>
          </div>
        </section>
      ) : null}

      {!loading && !loadError && visibleCount > 0 ? (
        <div className={view === "grid" ? "notes-grid all-notes__grid" : "notes-list"}>
          {filteredNotes.map((note) => (
            <NoteCard
              key={note.id}
              note={note}
              view={view}
              onDelete={setPendingDelete}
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
