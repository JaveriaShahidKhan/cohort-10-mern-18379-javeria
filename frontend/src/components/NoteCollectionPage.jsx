import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Filter, LayoutGrid, List, Plus, Search, X } from "lucide-react";
import Alert from "./Alert";
import ConfirmDialog from "./ConfirmDialog";
import FiltersPanel from "./FiltersPanel";
import Loader from "./Loader";
import NoteCard from "./NoteCard";
import { apiErrorMessage } from "../api/axiosInstance";
import { setNoteArchived, setNoteFavorite, setNotePinned, trashNote } from "../api/notes.api";
import {
  DEFAULT_FILTERS,
  countActiveFilters,
  filterNotes,
  getActiveFilterChips,
  normalizeFilters,
  removeFilterFrom,
} from "../utils/noteFilters";
import { persistView, readStoredView } from "../utils/viewPreference";

const FLASH_DURATION_MS = 4000;

// Shared shell for Favorites and Recent Notes. It reuses the All Notes search,
// filter popover, sorting, grid/list preference and card components; the caller
// only supplies the data source, copy and where to go when the list is empty.
export default function NoteCollectionPage({
  title,
  headerIcon: HeaderIcon,
  fetchNotes,
  storageKey,
  sortId,
  searchLabel,
  loadingLabel,
  errorTitle,
  emptyTitle: baseEmptyTitle,
  emptyMessage: baseEmptyMessage,
  collectionNoun,
  sortOptions,
  defaultSort,
  sortFunction,
  favoriteBehavior = "toggle",
  toolbarLabel,
}) {
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [search, setSearch] = useState("");
  const [appliedFilters, setAppliedFilters] = useState(() => ({ ...DEFAULT_FILTERS }));
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sortBy, setSortBy] = useState(defaultSort);
  const [view, setView] = useState(() => readStoredView(storageKey));
  const filterButtonRef = useRef(null);

  const [favoritePendingIds, setFavoritePendingIds] = useState(() => new Set());
  const [pinningId, setPinningId] = useState(null);
  const [archivingId, setArchivingId] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [flash, setFlash] = useState("");

  // One request per visit; search, filters, sorting and view all run locally.
  const loadNotes = useCallback(
    async ({ signal } = {}) => {
      setLoading(true);
      setLoadError("");

      try {
        const list = await fetchNotes();
        if (signal?.cancelled) return;
        setNotes(Array.isArray(list) ? list : []);
      } catch (requestError) {
        if (signal?.cancelled) return;
        setNotes([]);
        setLoadError(apiErrorMessage(requestError));
      } finally {
        if (!signal?.cancelled) setLoading(false);
      }
    },
    [fetchNotes],
  );

  useEffect(() => {
    const signal = { cancelled: false };
    loadNotes({ signal });
    return () => {
      signal.cancelled = true;
    };
  }, [loadNotes, reloadKey]);

  useEffect(() => {
    persistView(storageKey, view);
  }, [storageKey, view]);

  useEffect(() => {
    if (!flash) return undefined;
    const timer = setTimeout(() => setFlash(""), FLASH_DURATION_MS);
    return () => clearTimeout(timer);
  }, [flash]);

  const filteredNotes = useMemo(() => {
    const filtered = filterNotes(notes, { search, filters: appliedFilters });
    return sortFunction(filtered, sortBy);
  }, [notes, search, appliedFilters, sortBy, sortFunction]);

  const totalCount = notes.length;
  const visibleCount = filteredNotes.length;
  const activeFilterCount = countActiveFilters(appliedFilters);
  const hasActiveFilters = Boolean(search.trim() || activeFilterCount > 0);

  let countLabel = `${totalCount} ${totalCount === 1 ? "note" : "notes"}`;
  if (loading) countLabel = "Loading notes...";
  else if (loadError) countLabel = "Notes unavailable";
  else if (hasActiveFilters) {
    countLabel = `${totalCount} ${totalCount === 1 ? "note" : "notes"} · ${visibleCount} shown`;
  }

  let emptyTitle = baseEmptyTitle;
  let emptyMessage = baseEmptyMessage;
  if (notes.length > 0) {
    if (search.trim() && appliedFilters.category) {
      emptyTitle = `No ${appliedFilters.category} ${collectionNoun} match that search`;
      emptyMessage = "Try a different word, clear the search, or reset the filters.";
    } else if (search.trim()) {
      emptyTitle = `No ${collectionNoun} match that search`;
      emptyMessage = "Try a different word, or clear the search to see everything again.";
    } else if (activeFilterCount > 0) {
      if (appliedFilters.category && activeFilterCount === 1) {
        emptyTitle = `No ${collectionNoun} in ${appliedFilters.category}`;
        emptyMessage = "Pick another category or clear the filters.";
      } else {
        emptyTitle = `No ${collectionNoun} match these filters`;
        emptyMessage = "Try adjusting or clearing your filters.";
      }
    }
  }

  function clearFilters() {
    setSearch("");
    setAppliedFilters({ ...DEFAULT_FILTERS });
  }

  function handleApplyFilters(nextFilters) {
    setAppliedFilters(normalizeFilters(nextFilters));
    setFiltersOpen(false);
  }

  function handleClearAllFilters() {
    setAppliedFilters({ ...DEFAULT_FILTERS });
  }

  function handleRemoveAppliedFilter(key) {
    setAppliedFilters((current) => removeFilterFrom(current, key));
  }

  async function toggleFavorite(note) {
    if (favoritePendingIds.has(note.id)) return;

    const nextFavorite = !note.isFavorite;
    const originalIndex = notes.findIndex((item) => item.id === note.id);
    const removing = favoriteBehavior === "remove" && note.isFavorite;

    setActionError("");
    setFavoritePendingIds((current) => new Set(current).add(note.id));

    if (removing) {
      setNotes((current) => current.filter((item) => item.id !== note.id));
    } else {
      setNotes((current) =>
        current.map((item) => (item.id === note.id ? { ...item, isFavorite: nextFavorite } : item)),
      );
    }

    try {
      const updated = await setNoteFavorite(note.id, nextFavorite);
      if (removing) {
        setFlash("Removed from favorites");
      } else {
        setNotes((current) =>
          current.map((item) =>
            item.id === note.id
              ? {
                  ...item,
                  ...updated,
                  isFavorite: Boolean(updated.isFavorite),
                  lastViewedAt: item.lastViewedAt,
                }
              : item,
          ),
        );
      }
    } catch (requestError) {
      if (removing && requestError?.response?.status === 404) {
        // The note was deleted elsewhere; keep it off the page instead of
        // restoring a card that can no longer be opened.
        setFlash("That note no longer exists");
      } else if (removing) {
        setNotes((current) => {
          if (current.some((item) => item.id === note.id)) return current;
          const restored = [...current];
          const at = originalIndex >= 0 ? Math.min(originalIndex, restored.length) : restored.length;
          restored.splice(at, 0, note);
          return restored;
        });
        setActionError(apiErrorMessage(requestError));
      } else {
        setNotes((current) =>
          current.map((item) =>
            item.id === note.id ? { ...item, isFavorite: Boolean(note.isFavorite) } : item,
          ),
        );
        setActionError(apiErrorMessage(requestError));
      }
    } finally {
      setFavoritePendingIds((current) => {
        const next = new Set(current);
        next.delete(note.id);
        return next;
      });
    }
  }

  async function togglePin(note) {
    setPinningId(note.id);
    setActionError("");
    try {
      const updated = await setNotePinned(note.id, !note.pinned);
      setNotes((current) =>
        current.map((item) =>
          item.id === note.id
            ? { ...item, ...updated, lastViewedAt: item.lastViewedAt }
            : item,
        ),
      );
    } catch (requestError) {
      setActionError(apiErrorMessage(requestError));
    } finally {
      setPinningId(null);
    }
  }

  async function archiveNote(note) {
    if (archivingId === note.id) return;
    setArchivingId(note.id);
    setActionError("");
    try {
      await setNoteArchived(note.id, true);
      setNotes((current) => current.filter((item) => item.id !== note.id));
      setFlash("Note archived");
    } catch (requestError) {
      if (requestError?.response?.status === 404) {
        setNotes((current) => current.filter((item) => item.id !== note.id));
        setFlash("That note no longer exists");
      } else {
        setActionError(apiErrorMessage(requestError));
      }
    } finally {
      setArchivingId(null);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;

    setDeleting(true);
    setActionError("");
    try {
      await trashNote(pendingDelete.id);
      setNotes((current) => current.filter((note) => note.id !== pendingDelete.id));
      setFlash("Moved to Trash");
      setPendingDelete(null);
    } catch (requestError) {
      if (requestError?.response?.status === 404) {
        setNotes((current) => current.filter((note) => note.id !== pendingDelete.id));
        setFlash("That note no longer exists");
        setPendingDelete(null);
      } else {
        setActionError(apiErrorMessage(requestError));
      }
    } finally {
      setDeleting(false);
    }
  }

  const filterButtonLabel = activeFilterCount
    ? `Filter, ${activeFilterCount} active ${activeFilterCount === 1 ? "filter" : "filters"}`
    : "Filter";
  const activeFilterSummary = getActiveFilterChips(appliedFilters)
    .map((chip) => chip.label)
    .join(", ");

  return (
    <main className="page collection-page">
      <header className="page__header collection-page__header">
        <div className="collection-page__heading">
          {HeaderIcon ? (
            <span className="collection-page__icon" aria-hidden="true">
              <HeaderIcon size={18} />
            </span>
          ) : null}
          <div>
            <h1>{title}</h1>
            <p className="muted all-notes__count" aria-live="polite">
              {countLabel}
            </p>
          </div>
        </div>
      </header>

      <Alert tone="success">{flash}</Alert>
      <Alert>{actionError}</Alert>

      <div className="all-notes__search">
        <Search size={18} className="all-notes__search-icon" aria-hidden="true" />
        <input
          type="search"
          placeholder="Search title or content"
          aria-label={searchLabel}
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

      <div className="notes-toolbar-wrap">
        <section className="notes-toolbar" aria-label={toolbarLabel || `${title} toolbar`}>
          <div className="notes-toolbar__sort">
            <label className="notes-toolbar__sort-label" htmlFor={sortId}>
              Sort
            </label>
            <select
              id={sortId}
              className="notes-toolbar__select"
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value)}
            >
              {sortOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <button
            ref={filterButtonRef}
            type="button"
            className={`toolbar-button toolbar-button--filter${
              filtersOpen || activeFilterCount > 0 ? " toolbar-button--active" : ""
            }`}
            aria-expanded={filtersOpen}
            aria-controls="filters-panel"
            aria-label={filterButtonLabel}
            title={activeFilterCount > 0 ? `Active filters: ${activeFilterSummary}` : "Filter notes"}
            onClick={() => setFiltersOpen((open) => !open)}
          >
            <Filter size={16} aria-hidden="true" />
            <span>Filter</span>
            {activeFilterCount > 0 ? (
              <span className="toolbar-button__count" aria-hidden="true">
                {activeFilterCount}
              </span>
            ) : null}
          </button>

          <div className="view-toggle" role="group" aria-label="Note layout">
            <button
              type="button"
              className={`view-toggle__btn${view === "grid" ? " view-toggle__btn--active" : ""}`}
              aria-label="Grid view"
              aria-pressed={view === "grid"}
              title="Grid view"
              onClick={() => setView("grid")}
            >
              <LayoutGrid size={17} aria-hidden="true" />
            </button>
            <button
              type="button"
              className={`view-toggle__btn${view === "list" ? " view-toggle__btn--active" : ""}`}
              aria-label="List view"
              aria-pressed={view === "list"}
              title="List view"
              onClick={() => setView("list")}
            >
              <List size={17} aria-hidden="true" />
            </button>
          </div>
        </section>
      </div>

      {loading ? <Loader label={loadingLabel} /> : null}

      {!loading && loadError ? (
        <section className="card empty collection-page__error">
          <h2>{errorTitle}</h2>
          <Alert>{loadError}</Alert>
          <div className="empty__actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => setReloadKey((key) => key + 1)}
            >
              Try again
            </button>
          </div>
        </section>
      ) : null}

      {!loading && !loadError && visibleCount === 0 ? (
        <section className="card empty collection-page__empty">
          {HeaderIcon ? (
            <span className="collection-page__empty-icon" aria-hidden="true">
              <HeaderIcon size={24} />
            </span>
          ) : null}
          <h2>{emptyTitle}</h2>
          <p className="muted">{emptyMessage}</p>
          <div className="empty__actions">
            {hasActiveFilters ? (
              <button type="button" className="btn btn--ghost" onClick={clearFilters}>
                Clear filters
              </button>
            ) : (
              <>
                <Link className="btn btn--primary" to="/notes">
                  Browse all notes
                </Link>
                <Link className="btn btn--ghost" to="/notes/new">
                  <Plus size={16} aria-hidden="true" />
                  New Note
                </Link>
              </>
            )}
          </div>
        </section>
      ) : null}

      {!loading && !loadError && visibleCount > 0 ? (
        <div className={view === "grid" ? "notes-grid" : "notes-list"}>
          {filteredNotes.map((note) => (
            <NoteCard
              key={note.id}
              note={note}
              view={view}
              onDelete={setPendingDelete}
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

      {filtersOpen ? (
        <FiltersPanel
          anchorRef={filterButtonRef}
          appliedFilters={appliedFilters}
          onClose={() => setFiltersOpen(false)}
          onApply={handleApplyFilters}
          onClearAll={handleClearAllFilters}
          onRemoveAppliedFilter={handleRemoveAppliedFilter}
        />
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
