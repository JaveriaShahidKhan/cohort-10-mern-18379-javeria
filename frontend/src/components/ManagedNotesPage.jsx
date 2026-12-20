import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Archive,
  ArchiveRestore,
  Filter,
  LayoutGrid,
  List,
  ListChecks,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import Alert from "./Alert";
import ConfirmDialog from "./ConfirmDialog";
import FiltersPanel from "./FiltersPanel";
import Loader from "./Loader";
import NoteCard from "./NoteCard";
import { apiErrorMessage } from "../api/axiosInstance";
import {
  bulkNotes,
  deleteNotePermanently,
  emptyTrash,
  getArchivedNotes,
  getTrashedNotes,
  restoreNote,
  setNoteArchived,
  trashNote,
} from "../api/notes.api";
import {
  DEFAULT_FILTERS,
  countActiveFilters,
  filterNotes,
  getActiveFilterChips,
  normalizeFilters,
  removeFilterFrom,
} from "../utils/noteFilters";
import { sortNotesBy } from "../utils/sortNotes";
import {
  ARCHIVE_SORT_OPTIONS,
  TRASH_SORT_OPTIONS,
  persistView,
  readStoredView,
} from "../utils/viewPreference";

const FLASH_DURATION_MS = 4000;

const CONFIG = {
  archive: {
    title: "Archive",
    Icon: Archive,
    fetchNotes: getArchivedNotes,
    noun: "archived notes",
    emptyTitle: "Nothing archived yet",
    emptyMessage: "Notes you archive will wait here, out of your way, until you need them again.",
    searchLabel: "Search archived notes",
    searchPlaceholder: "Search archive",
    loadingLabel: "Loading archived notes...",
    errorTitle: "Could not load your archive",
    storageKey: "notes.archive.view",
    sortId: "archive-sort",
    sortOptions: ARCHIVE_SORT_OPTIONS,
    defaultSort: "archived",
    toolbarLabel: "Archive toolbar",
    hasEmptyTrash: false,
  },
  trash: {
    title: "Trash",
    Icon: Trash2,
    fetchNotes: getTrashedNotes,
    noun: "notes in Trash",
    emptyTitle: "Trash is empty",
    emptyMessage: "Notes you move to Trash stay here until you restore or permanently delete them.",
    searchLabel: "Search trashed notes",
    searchPlaceholder: "Search trash",
    loadingLabel: "Loading Trash...",
    errorTitle: "Could not load Trash",
    storageKey: "notes.trash.view",
    sortId: "trash-sort",
    sortOptions: TRASH_SORT_OPTIONS,
    defaultSort: "trashed",
    toolbarLabel: "Trash toolbar",
    hasEmptyTrash: true,
  },
};

function plural(count, singular, pluralForm) {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

export default function ManagedNotesPage({ variant }) {
  const config = CONFIG[variant];
  const { Icon: HeaderIcon, fetchNotes } = config;
  const location = useLocation();
  const navigate = useNavigate();

  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [search, setSearch] = useState("");
  const [appliedFilters, setAppliedFilters] = useState(() => ({ ...DEFAULT_FILTERS }));
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sortBy, setSortBy] = useState(config.defaultSort);
  const [view, setView] = useState(() => readStoredView(config.storageKey));
  const filterButtonRef = useRef(null);

  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [pending, setPending] = useState({});
  const [bulkBusy, setBulkBusy] = useState(false);
  const [emptyBusy, setEmptyBusy] = useState(false);

  const [pendingTrash, setPendingTrash] = useState(null);
  const [trashing, setTrashing] = useState(false);
  const [pendingPermanent, setPendingPermanent] = useState(null);
  const [permanentBusy, setPermanentBusy] = useState(false);
  const [bulkConfirm, setBulkConfirm] = useState(null);
  const [emptyConfirm, setEmptyConfirm] = useState(false);

  const [flash, setFlash] = useState(location.state?.flash ?? "");

  // Clear a route flash once shown so refreshing does not repeat it.
  useEffect(() => {
    if (!location.state?.flash) return;
    navigate(location.pathname, { replace: true, state: null });
  }, [location.pathname, location.state, navigate]);

  useEffect(() => {
    if (!flash) return undefined;
    const timer = setTimeout(() => setFlash(""), FLASH_DURATION_MS);
    return () => clearTimeout(timer);
  }, [flash]);

  useEffect(() => {
    persistView(config.storageKey, view);
  }, [config.storageKey, view]);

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
    setSelectedIds(new Set());
  }, [search, appliedFilters]);

  const filteredNotes = useMemo(() => {
    const filtered = filterNotes(notes, { search, filters: appliedFilters });
    return sortNotesBy(filtered, sortBy);
  }, [notes, search, appliedFilters, sortBy]);

  const totalCount = notes.length;
  const visibleCount = filteredNotes.length;
  const selectedCount = selectedIds.size;
  const activeFilterCount = countActiveFilters(appliedFilters);
  const hasActiveFilters = Boolean(search.trim() || activeFilterCount > 0);
  const allVisibleSelected =
    visibleCount > 0 && filteredNotes.every((note) => selectedIds.has(note.id));
  const busy = bulkBusy || emptyBusy || Object.keys(pending).length > 0;

  let countLabel = plural(totalCount, "note", "notes");
  if (loading) countLabel = "Loading notes...";
  else if (loadError) countLabel = "Notes unavailable";
  else if (hasActiveFilters) countLabel = `${plural(totalCount, "note", "notes")} · ${visibleCount} shown`;

  let emptyTitle = config.emptyTitle;
  let emptyMessage = config.emptyMessage;
  if (totalCount > 0) {
    if (search.trim() && appliedFilters.category) {
      emptyTitle = `No ${appliedFilters.category} ${config.noun} match that search`;
      emptyMessage = "Try a different word, clear the search, or reset the filters.";
    } else if (search.trim()) {
      emptyTitle = `No ${config.noun} match that search`;
      emptyMessage = "Try a different word, or clear the search to see everything again.";
    } else if (activeFilterCount > 0) {
      if (appliedFilters.category && activeFilterCount === 1) {
        emptyTitle = `No ${config.noun} in ${appliedFilters.category}`;
        emptyMessage = "Pick another category or clear the filters.";
      } else {
        emptyTitle = `No ${config.noun} match these filters`;
        emptyMessage = "Try adjusting or clearing your filters.";
      }
    }
  }

  const filterButtonLabel = activeFilterCount
    ? `Filter, ${activeFilterCount} active ${activeFilterCount === 1 ? "filter" : "filters"}`
    : "Filter";
  const activeFilterSummary = getActiveFilterChips(appliedFilters)
    .map((chip) => chip.label)
    .join(", ");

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

  function clearPending(id) {
    setPending((current) => {
      const next = { ...current };
      delete next[id];
      return next;
    });
  }

  function removeNote(id) {
    setNotes((current) => current.filter((item) => item.id !== id));
    setSelectedIds((current) => {
      if (!current.has(id)) return current;
      const next = new Set(current);
      next.delete(id);
      return next;
    });
  }

  function toggleSelectionMode() {
    if (selectionMode) {
      setSelectionMode(false);
      setSelectedIds(new Set());
      return;
    }
    setSelectionMode(true);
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
    if (allVisibleSelected) {
      setSelectedIds(new Set());
      return;
    }
    setSelectedIds(new Set(filteredNotes.map((note) => note.id)));
  }

  function exitSelectionMode() {
    setSelectionMode(false);
    setSelectedIds(new Set());
  }

  async function runSingle(note, action, request, successMessage) {
    if (pending[note.id]) return;
    setPending((current) => ({ ...current, [note.id]: action }));
    setActionError("");

    try {
      await request();
      removeNote(note.id);
      setFlash(successMessage);
    } catch (requestError) {
      if (requestError?.response?.status === 404) {
        removeNote(note.id);
        setFlash("That note no longer exists");
      } else {
        setActionError(apiErrorMessage(requestError));
      }
    } finally {
      clearPending(note.id);
    }
  }

  function unarchiveNote(note) {
    return runSingle(note, "unarchive", () => setNoteArchived(note.id, false), "Note unarchived");
  }

  function restoreOne(note) {
    return runSingle(note, "restore", () => restoreNote(note.id), "Note restored");
  }

  function requestTrash(note) {
    if (pending[note.id]) return;
    setPendingTrash(note);
  }

  async function confirmTrash() {
    const note = pendingTrash;
    if (!note) return;
    if (pending[note.id]) return;

    setTrashing(true);
    setPending((current) => ({ ...current, [note.id]: "trash" }));
    setActionError("");

    try {
      await trashNote(note.id);
      removeNote(note.id);
      setFlash("Moved to Trash");
      setPendingTrash(null);
    } catch (requestError) {
      if (requestError?.response?.status === 404) {
        removeNote(note.id);
        setFlash("That note no longer exists");
      } else {
        setActionError(apiErrorMessage(requestError));
      }
      setPendingTrash(null);
    } finally {
      setTrashing(false);
      clearPending(note.id);
    }
  }

  function requestPermanentDelete(note) {
    if (pending[note.id]) return;
    setPendingPermanent(note);
  }

  async function confirmPermanentDelete() {
    const note = pendingPermanent;
    if (!note) return;
    if (pending[note.id]) return;

    setPermanentBusy(true);
    setPending((current) => ({ ...current, [note.id]: "permanent" }));
    setActionError("");

    try {
      await deleteNotePermanently(note.id);
      removeNote(note.id);
      setFlash("Note permanently deleted");
      setPendingPermanent(null);
    } catch (requestError) {
      if (requestError?.response?.status === 404) {
        removeNote(note.id);
        setFlash("That note no longer exists");
      } else {
        setActionError(apiErrorMessage(requestError));
      }
      setPendingPermanent(null);
    } finally {
      setPermanentBusy(false);
      clearPending(note.id);
    }
  }

  async function executeBulk(action) {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;

    setBulkBusy(true);
    setActionError("");
    try {
      await bulkNotes(action, ids);
      setNotes((current) => current.filter((note) => !selectedIds.has(note.id)));
      const messages = {
        unarchive: `${plural(ids.length, "note", "notes")} unarchived`,
        trash: `${plural(ids.length, "note", "notes")} moved to Trash`,
        restore: `${plural(ids.length, "note", "notes")} restored`,
        delete: `${plural(ids.length, "note", "notes")} permanently deleted`,
      };
      setFlash(messages[action]);
      setSelectedIds(new Set());
      setSelectionMode(false);
    } catch (requestError) {
      setActionError(apiErrorMessage(requestError));
      const status = requestError?.response?.status;
      if (status === 404 || status === 409) {
        // The selection went stale in another tab; refresh instead of leaving
        // cards on screen that no longer match their real state.
        setSelectedIds(new Set());
        setSelectionMode(false);
        setReloadKey((key) => key + 1);
      }
    } finally {
      setBulkBusy(false);
    }
  }

  async function confirmBulk() {
    const action = bulkConfirm;
    if (!action) return;
    await executeBulk(action);
    setBulkConfirm(null);
  }

  async function confirmEmptyTrash() {
    if (emptyBusy) return;
    setEmptyBusy(true);
    setActionError("");
    try {
      const result = await emptyTrash();
      const deleted = result?.deletedCount ?? totalCount;
      setNotes([]);
      setSelectedIds(new Set());
      setSelectionMode(false);
      setFlash(deleted > 0 ? `${plural(deleted, "note", "notes")} permanently deleted` : "Trash is already empty");
      setEmptyConfirm(false);
    } catch (requestError) {
      setActionError(apiErrorMessage(requestError));
      setEmptyConfirm(false);
    } finally {
      setEmptyBusy(false);
    }
  }

  const bulkCopy =
    bulkConfirm === "trash"
      ? {
          title: `Move ${plural(selectedCount, "note", "notes")} to Trash?`,
          message: "The selected notes will be moved to Trash. You can restore them later.",
          confirmLabel: selectedCount === 1 ? "Move to Trash" : "Move selected to Trash",
        }
      : {
          title: `Delete ${plural(selectedCount, "note", "notes")} permanently?`,
          message: "The selected notes will be permanently removed. This cannot be undone.",
          confirmLabel: selectedCount === 1 ? "Delete Permanently" : "Delete Selected Permanently",
        };

  return (
    <main className="page collection-page managed-page">
      <header className="page__header collection-page__header">
        <div className="collection-page__heading">
          <span className="collection-page__icon" aria-hidden="true">
            <HeaderIcon size={18} />
          </span>
          <div>
            <h1>{config.title}</h1>
            <p className="muted all-notes__count" aria-live="polite">
              {countLabel}
            </p>
          </div>
        </div>

        {config.hasEmptyTrash && !loading && !loadError && totalCount > 0 ? (
          <button
            type="button"
            className="btn btn--ghost btn--danger-ghost"
            onClick={() => setEmptyConfirm(true)}
            disabled={busy}
            title="Permanently delete everything in Trash"
          >
            <Trash2 size={16} aria-hidden="true" />
            Empty Trash
          </button>
        ) : null}
      </header>

      <Alert tone="success">{flash}</Alert>
      <Alert>{actionError}</Alert>

      <div className="all-notes__search">
        <Search size={18} className="all-notes__search-icon" aria-hidden="true" />
        <input
          type="search"
          placeholder={config.searchPlaceholder}
          aria-label={config.searchLabel}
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
        <section className="notes-toolbar" aria-label={config.toolbarLabel}>
          <button
            type="button"
            className={`toolbar-button${selectionMode ? " toolbar-button--active" : ""}`}
            aria-pressed={selectionMode}
            onClick={toggleSelectionMode}
            disabled={!selectionMode && (visibleCount === 0 || busy)}
          >
            <ListChecks size={17} aria-hidden="true" />
            <span>Select</span>
          </button>

          <div className="notes-toolbar__sort">
            <label className="notes-toolbar__sort-label" htmlFor={config.sortId}>
              Sort
            </label>
            <select
              id={config.sortId}
              className="notes-toolbar__select"
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value)}
            >
              {config.sortOptions.map((option) => (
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

              {variant === "archive" ? (
                <>
                  <button
                    type="button"
                    className="selection-bar__action"
                    onClick={() => executeBulk("unarchive")}
                    disabled={selectedCount === 0 || bulkBusy}
                  >
                    <ArchiveRestore size={15} aria-hidden="true" />
                    Unarchive
                  </button>
                  <button
                    type="button"
                    className="selection-bar__action selection-bar__action--danger"
                    onClick={() => setBulkConfirm("trash")}
                    disabled={selectedCount === 0 || bulkBusy}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                    Move to Trash
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="selection-bar__action"
                    onClick={() => executeBulk("restore")}
                    disabled={selectedCount === 0 || bulkBusy}
                  >
                    <RotateCcw size={15} aria-hidden="true" />
                    Restore
                  </button>
                  <button
                    type="button"
                    className="selection-bar__action selection-bar__action--danger"
                    onClick={() => setBulkConfirm("delete")}
                    disabled={selectedCount === 0 || bulkBusy}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                    Delete Permanently
                  </button>
                </>
              )}

              <button
                type="button"
                className="selection-bar__exit"
                onClick={exitSelectionMode}
                disabled={bulkBusy}
              >
                Exit selection
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {loading ? <Loader label={config.loadingLabel} /> : null}

      {!loading && loadError ? (
        <section className="card empty collection-page__error">
          <h2>{config.errorTitle}</h2>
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
          <span className="collection-page__empty-icon" aria-hidden="true">
            <HeaderIcon size={24} />
          </span>
          <h2>{emptyTitle}</h2>
          <p className="muted">{emptyMessage}</p>
          <div className="empty__actions">
            {hasActiveFilters ? (
              <button type="button" className="btn btn--ghost" onClick={clearFilters}>
                Clear filters
              </button>
            ) : (
              <Link className="btn btn--primary" to="/notes">
                Browse all notes
              </Link>
            )}
          </div>
        </section>
      ) : null}

      {!loading && !loadError && visibleCount > 0 ? (
        <div className={view === "grid" ? "notes-grid" : "notes-list"}>
          {filteredNotes.map((note) =>
            variant === "archive" ? (
              <NoteCard
                key={note.id}
                note={note}
                variant="archive"
                view={view}
                onUnarchive={unarchiveNote}
                archiving={pending[note.id] === "unarchive"}
                onDelete={requestTrash}
                deleting={pending[note.id] === "trash"}
                selectable={selectionMode}
                selected={selectedIds.has(note.id)}
                onSelect={toggleSelectNote}
              />
            ) : (
              <NoteCard
                key={note.id}
                note={note}
                variant="trash"
                view={view}
                onRestore={restoreOne}
                restoring={pending[note.id] === "restore"}
                onDeletePermanently={requestPermanentDelete}
                deletingPermanently={pending[note.id] === "permanent"}
                selectable={selectionMode}
                selected={selectedIds.has(note.id)}
                onSelect={toggleSelectNote}
              />
            ),
          )}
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
        open={Boolean(pendingTrash)}
        title="Move this note to Trash?"
        message={
          pendingTrash
            ? `"${pendingTrash.title}" will be moved to Trash. You can restore it later.`
            : ""
        }
        confirmLabel="Move to Trash"
        busy={trashing}
        onConfirm={confirmTrash}
        onCancel={() => setPendingTrash(null)}
      />

      <ConfirmDialog
        open={Boolean(pendingPermanent)}
        title="Delete permanently?"
        message={
          pendingPermanent
            ? `"${pendingPermanent.title}" will be permanently deleted. This cannot be undone.`
            : ""
        }
        confirmLabel="Delete Permanently"
        busy={permanentBusy}
        onConfirm={confirmPermanentDelete}
        onCancel={() => setPendingPermanent(null)}
      />

      <ConfirmDialog
        open={Boolean(bulkConfirm)}
        title={bulkCopy.title}
        message={bulkCopy.message}
        confirmLabel={bulkCopy.confirmLabel}
        busy={bulkBusy}
        onConfirm={confirmBulk}
        onCancel={() => setBulkConfirm(null)}
      />

      <ConfirmDialog
        open={emptyConfirm}
        title="Empty Trash?"
        message={`All ${plural(totalCount, "note", "notes")} in Trash will be permanently deleted. This cannot be undone.`}
        confirmLabel="Empty Trash"
        busy={emptyBusy}
        onConfirm={confirmEmptyTrash}
        onCancel={() => setEmptyConfirm(false)}
      />
    </main>
  );
}
