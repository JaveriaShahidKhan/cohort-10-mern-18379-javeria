import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Archive,
  Filter,
  LayoutGrid,
  List,
  ListChecks,
  Pin,
  PinOff,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import Alert from "../components/Alert";
import ConfirmDialog from "../components/ConfirmDialog";
import FiltersPanel from "../components/FiltersPanel";
import Loader from "../components/Loader";
import Logo from "../components/Logo";
import NoteCard from "../components/NoteCard";
import { apiErrorMessage } from "../api/axiosInstance";
import { bulkNotes, getNotes, setNoteArchived, setNoteFavorite, setNotePinned, trashNote } from "../api/notes.api";
import { getTags } from "../api/tags.api";
import { sortNotesBy } from "../utils/sortNotes";
import { NOTE_SORT_OPTIONS, persistView, readStoredView } from "../utils/viewPreference";
import {
  DEFAULT_FILTERS,
  countActiveFilters,
  filterNotes,
  getActiveFilterChips,
  normalizeFilters,
  parseTagIdsParam,
  removeFilterFrom,
} from "../utils/noteFilters";

const VIEW_STORAGE_KEY = "notes.all.view";
const FLASH_DURATION_MS = 4000;
const SORT_OPTIONS = NOTE_SORT_OPTIONS;

export default function AllNotes() {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlTagKey = searchParams.get("tagIds") || "";
  const urlTagIds = useMemo(() => parseTagIdsParam(urlTagKey), [urlTagKey]);

  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [availableTags, setAvailableTags] = useState([]);
  const [tagsLoading, setTagsLoading] = useState(true);
  const [tagsLoadError, setTagsLoadError] = useState("");

  const [search, setSearch] = useState("");
  const [appliedFilters, setAppliedFilters] = useState(() =>
    normalizeFilters({ tagIds: parseTagIdsParam(urlTagKey) }),
  );
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sortBy, setSortBy] = useState("oldest");
  const [view, setView] = useState(() => readStoredView(VIEW_STORAGE_KEY));
  const filterButtonRef = useRef(null);

  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [bulkBusy, setBulkBusy] = useState(false);

  const [flash, setFlash] = useState("");
  const [pendingDelete, setPendingDelete] = useState(null);
  const [pendingBulkDelete, setPendingBulkDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [pinningId, setPinningId] = useState(null);
  const [archivingId, setArchivingId] = useState(null);
  const [favoritePendingIds, setFavoritePendingIds] = useState(() => new Set());

  // Notes are fetched once for this page; search, filters, sort and view all
  // run locally on that snapshot so browsing does not trigger extra API calls.
  const loadNotes = useCallback(async ({ signal } = {}) => {
    setLoading(true);
    setLoadError("");

    try {
      const list = await getNotes();
      if (signal?.cancelled) return;
      setNotes(Array.isArray(list) ? list : []);
      setSelectedIds(new Set());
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
    const signal = { cancelled: false };
    setTagsLoading(true);
    setTagsLoadError("");
    getTags()
      .then((list) => {
        if (!signal.cancelled) setAvailableTags(Array.isArray(list) ? list : []);
      })
      .catch((requestError) => {
        if (!signal.cancelled) {
          setAvailableTags([]);
          setTagsLoadError(apiErrorMessage(requestError));
        }
      })
      .finally(() => {
        if (!signal.cancelled) setTagsLoading(false);
      });
    return () => {
      signal.cancelled = true;
    };
  }, [reloadKey]);

  // Tag links (for example from the Tags page) carry ?tagIds=1,2. Keep the
  // applied filter in sync without refetching the notes.
  useEffect(() => {
    setAppliedFilters((current) => {
      if (current.tagIds.join(",") === urlTagIds.join(",")) return current;
      return { ...current, tagIds: urlTagIds };
    });
  }, [urlTagIds]);

  function syncTagIdsInUrl(nextTagIds) {
    if ((searchParams.get("tagIds") || "") === nextTagIds.join(",")) return;
    const next = new URLSearchParams(searchParams);
    if (nextTagIds.length > 0) next.set("tagIds", nextTagIds.join(","));
    else next.delete("tagIds");
    setSearchParams(next, { replace: true });
  }

  useEffect(() => {
    persistView(VIEW_STORAGE_KEY, view);
  }, [view]);

  useEffect(() => {
    if (!flash) return undefined;
    const timer = setTimeout(() => setFlash(""), FLASH_DURATION_MS);
    return () => clearTimeout(timer);
  }, [flash]);

  // Selected notes that become hidden by a new search/filter must not linger
  // in the bulk selection.
  useEffect(() => {
    setSelectedIds(new Set());
  }, [search, appliedFilters]);

  const filteredNotes = useMemo(() => {
    const filtered = filterNotes(notes, { search, filters: appliedFilters });
    return sortNotesBy(filtered, sortBy);
  }, [notes, search, appliedFilters, sortBy]);

  const totalCount = notes.length;
  const visibleCount = filteredNotes.length;
  const activeFilterCount = countActiveFilters(appliedFilters);
  const hasActiveFilters = Boolean(search.trim() || activeFilterCount > 0);
  const newNoteTo = appliedFilters.category
    ? `/notes/new?category=${encodeURIComponent(appliedFilters.category)}`
    : "/notes/new";

  const selectedCount = selectedIds.size;
  const allVisibleSelected =
    visibleCount > 0 && filteredNotes.every((note) => selectedIds.has(note.id));

  let countLabel = `${totalCount} ${totalCount === 1 ? "note" : "notes"}`;
  if (loading) countLabel = "Loading notes...";
  else if (loadError) countLabel = "Notes unavailable";
  else if (hasActiveFilters) {
    countLabel = `${totalCount} ${totalCount === 1 ? "note" : "notes"} · ${visibleCount} shown`;
  }

  let emptyTitle = "No notes yet";
  let emptyMessage = "Create your first note to get started.";
  if (notes.length > 0) {
    if (search.trim() && appliedFilters.category) {
      emptyTitle = `No ${appliedFilters.category} notes match that search`;
      emptyMessage = "Try a different word, clear the search, or reset the filters to see all notes.";
    } else if (search.trim()) {
      emptyTitle = "No notes match that search";
      emptyMessage = "Try a different word, or clear the search to see all your notes.";
    } else if (activeFilterCount > 0) {
      if (appliedFilters.category && activeFilterCount === 1) {
        emptyTitle = `No notes in ${appliedFilters.category}`;
        emptyMessage = "Pick another category, or create a note in this one.";
      } else {
        emptyTitle = "No notes match these filters";
        emptyMessage = "Try adjusting or clearing your filters to see more notes.";
      }
    }
  }

  function clearFilters() {
    setSearch("");
    setAppliedFilters({ ...DEFAULT_FILTERS, tagIds: [] });
    syncTagIdsInUrl([]);
  }

  function handleApplyFilters(nextFilters) {
    const normalized = normalizeFilters(nextFilters);
    setAppliedFilters(normalized);
    setFiltersOpen(false);
    syncTagIdsInUrl(normalized.tagIds);
  }

  function handleClearAllFilters() {
    setAppliedFilters({ ...DEFAULT_FILTERS, tagIds: [] });
    syncTagIdsInUrl([]);
  }

  function handleRemoveAppliedFilter(key) {
    const next = removeFilterFrom(appliedFilters, key);
    setAppliedFilters(next);
    if (key === "tagIds" || key.startsWith("tag:")) syncTagIdsInUrl(next.tagIds);
  }

  function toggleSelectionMode() {
    if (selectionMode) {
      setSelectionMode(false);
      setSelectedIds(new Set());
    } else {
      setSelectionMode(true);
    }
  }

  function exitSelectionMode() {
    setSelectionMode(false);
    setSelectedIds(new Set());
  }

  function toggleSelectNote(id) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectAllVisible() {
    const visibleIds = filteredNotes.map((note) => note.id);
    if (allVisibleSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(visibleIds));
    }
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

  async function toggleFavorite(note) {
    if (favoritePendingIds.has(note.id)) return;

    const nextFavorite = !note.isFavorite;
    setActionError("");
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
    } catch (requestError) {
      setNotes((current) =>
        current.map((item) =>
          item.id === note.id ? { ...item, isFavorite: Boolean(note.isFavorite) } : item,
        ),
      );
      setActionError(apiErrorMessage(requestError));
    } finally {
      setFavoritePendingIds((current) => {
        const next = new Set(current);
        next.delete(note.id);
        return next;
      });
    }
  }

  async function bulkSetPinned(pinned) {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;

    setBulkBusy(true);
    setActionError("");
    try {
      const updatedNotes = await Promise.all(ids.map((id) => setNotePinned(id, pinned)));
      const updatedById = new Map(updatedNotes.map((note) => [note.id, note]));
      setNotes((current) =>
        current.map((item) => (updatedById.has(item.id) ? { ...item, ...updatedById.get(item.id) } : item)),
      );
      setFlash(`${ids.length} ${ids.length === 1 ? "note" : "notes"} ${pinned ? "pinned" : "unpinned"}`);
    } catch (requestError) {
      setActionError(apiErrorMessage(requestError));
    } finally {
      setBulkBusy(false);
    }
  }

  async function archiveNote(note) {
    if (archivingId === note.id) return;
    setArchivingId(note.id);
    setActionError("");
    try {
      await setNoteArchived(note.id, true);
      setNotes((current) => current.filter((item) => item.id !== note.id));
      setSelectedIds((current) => {
        if (!current.has(note.id)) return current;
        const next = new Set(current);
        next.delete(note.id);
        return next;
      });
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

  async function bulkArchive() {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;

    setBulkBusy(true);
    setActionError("");
    try {
      await bulkNotes("archive", ids);
      setNotes((current) => current.filter((note) => !selectedIds.has(note.id)));
      setFlash(`${ids.length} ${ids.length === 1 ? "note" : "notes"} archived`);
      setSelectedIds(new Set());
      setSelectionMode(false);
    } catch (requestError) {
      setActionError(apiErrorMessage(requestError));
    } finally {
      setBulkBusy(false);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;

    setDeleting(true);
    setActionError("");
    try {
      await trashNote(pendingDelete.id);
      setNotes((current) => current.filter((note) => note.id !== pendingDelete.id));
      setSelectedIds((current) => {
        if (!current.has(pendingDelete.id)) return current;
        const next = new Set(current);
        next.delete(pendingDelete.id);
        return next;
      });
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

  async function confirmBulkDelete() {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;

    setBulkBusy(true);
    setActionError("");
    try {
      await bulkNotes("trash", ids);
      setNotes((current) => current.filter((note) => !selectedIds.has(note.id)));
      setFlash(`${ids.length} ${ids.length === 1 ? "note" : "notes"} moved to Trash`);
      setPendingBulkDelete(false);
      setSelectedIds(new Set());
      setSelectionMode(false);
    } catch (requestError) {
      setActionError(apiErrorMessage(requestError));
    } finally {
      setBulkBusy(false);
    }
  }

  const filterButtonLabel = activeFilterCount
    ? `Filter, ${activeFilterCount} active ${activeFilterCount === 1 ? "filter" : "filters"}`
    : "Filter";
  const activeFilterSummary = getActiveFilterChips(appliedFilters, availableTags)
    .map((chip) => chip.label)
    .join(", ");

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

      <div className="notes-toolbar-wrap">
        <section className="notes-toolbar" aria-label="Notes toolbar">
          <button
            type="button"
            className={`toolbar-button${selectionMode ? " toolbar-button--active" : ""}`}
            aria-pressed={selectionMode}
            onClick={toggleSelectionMode}
          >
            <ListChecks size={17} aria-hidden="true" />
            <span>Select</span>
          </button>

          <div className="notes-toolbar__sort">
            <label className="notes-toolbar__sort-label" htmlFor="all-notes-sort">
              Sort
            </label>
            <select
              id="all-notes-sort"
              className="notes-toolbar__select"
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value)}
            >
              {SORT_OPTIONS.map((option) => (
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

        {selectionMode ? (
          <div className="selection-bar" role="region" aria-label="Bulk selection" aria-busy={bulkBusy}>
            <span className="selection-bar__count" role="status" aria-live="polite">
              {selectedCount} selected
            </span>
            <div className="selection-bar__actions">
              <button
                type="button"
                className="selection-bar__link"
                onClick={toggleSelectAllVisible}
                disabled={visibleCount === 0 || bulkBusy}
              >
                {allVisibleSelected ? "Clear selection" : "Select all"}
              </button>
              <button
                type="button"
                className="selection-bar__action"
                onClick={() => bulkSetPinned(true)}
                disabled={selectedCount === 0 || bulkBusy}
              >
                <Pin size={15} aria-hidden="true" />
                Pin
              </button>
              <button
                type="button"
                className="selection-bar__action"
                onClick={() => bulkSetPinned(false)}
                disabled={selectedCount === 0 || bulkBusy}
              >
                <PinOff size={15} aria-hidden="true" />
                Unpin
              </button>
              <button
                type="button"
                className="selection-bar__action"
                onClick={bulkArchive}
                disabled={selectedCount === 0 || bulkBusy}
              >
                <Archive size={15} aria-hidden="true" />
                Archive
              </button>
              <button
                type="button"
                className="selection-bar__action"
                onClick={() => setPendingBulkDelete(true)}
                disabled={selectedCount === 0 || bulkBusy}
              >
                <Trash2 size={15} aria-hidden="true" />
                Move to Trash
              </button>
              <button type="button" className="selection-bar__exit" onClick={exitSelectionMode} disabled={bulkBusy}>
                Exit selection
              </button>
            </div>
          </div>
        ) : null}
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
          <Logo variant="icon" size={56} className="empty__logo" />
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
              onToggleFavorite={toggleFavorite}
              favoriting={favoritePendingIds.has(note.id)}
              onArchive={archiveNote}
              archiving={archivingId === note.id}
              selectable={selectionMode}
              selected={selectedIds.has(note.id)}
              onSelect={toggleSelectNote}
            />
          ))}
        </div>
      ) : null}

      {filtersOpen ? (
        <FiltersPanel
          anchorRef={filterButtonRef}
          appliedFilters={appliedFilters}
          tags={availableTags}
          tagsLoading={tagsLoading}
          tagsError={tagsLoadError}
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

      <ConfirmDialog
        open={pendingBulkDelete}
        title={`Move ${selectedCount} ${selectedCount === 1 ? "note" : "notes"} to Trash?`}
        message="The selected notes will be moved to Trash. You can restore them later."
        confirmLabel={selectedCount === 1 ? "Move to Trash" : "Move selected to Trash"}
        busy={bulkBusy}
        onConfirm={confirmBulkDelete}
        onCancel={() => setPendingBulkDelete(false)}
      />
    </main>
  );
}
