import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Save, Trash2, X } from "lucide-react";
import { CATEGORIES } from "../constants/categories";
import {
  DEFAULT_FILTERS,
  areFiltersEqual,
  getActiveFilterChips,
  getDateErrors,
  normalizeFilters,
  removeFilterFrom,
} from "../utils/noteFilters";

const SAVED_SEARCHES_KEY = "notes.savedSearches";
const POPOVER_WIDTH = 388;
const VIEWPORT_MARGIN = 12;
const ANCHOR_GAP = 10;
const POPOVER_MAX_HEIGHT = 620;
const MOBILE_BREAKPOINT = 640;

const STATUS_OPTIONS = [
  { value: "", label: "All Notes" },
  { value: "pinned", label: "Pinned" },
  { value: "unpinned", label: "Unpinned" },
];

function readSavedSearches() {
  try {
    const raw = localStorage.getItem(SAVED_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed
      .filter(
        (item) =>
          item &&
          typeof item.name === "string" &&
          item.name.trim() &&
          item.filters &&
          typeof item.filters === "object",
      )
      .map((item) => ({
        id: String(item.id ?? item.name),
        name: item.name.trim(),
        filters: normalizeFilters(item.filters),
      }));
  } catch {
    return [];
  }
}

function persistSavedSearches(list) {
  try {
    localStorage.setItem(SAVED_SEARCHES_KEY, JSON.stringify(list));
  } catch {
    // Storage can be unavailable; presets still work for this visit.
  }
}

function summarizeFilters(filters, tags) {
  const chips = getActiveFilterChips(filters, tags);
  return chips.length > 0 ? chips.map((chip) => chip.label).join(" · ") : "No filters";
}

function tagTone(tagId) {
  return Math.abs(Number(tagId) || 0) % 4;
}

function calculatePosition(anchor) {
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const width = Math.min(POPOVER_WIDTH, Math.max(0, viewportWidth - VIEWPORT_MARGIN * 2));

  let left = VIEWPORT_MARGIN;
  let top = VIEWPORT_MARGIN;
  let caretLeft = 28;
  const anchorRect = anchor?.getBoundingClientRect?.();

  if (anchorRect) {
    top = Math.max(VIEWPORT_MARGIN, anchorRect.bottom + ANCHOR_GAP);
    left =
      viewportWidth <= MOBILE_BREAKPOINT
        ? VIEWPORT_MARGIN
        : Math.min(Math.max(VIEWPORT_MARGIN, anchorRect.left), viewportWidth - width - VIEWPORT_MARGIN);

    if (anchorRect.width > 0) {
      caretLeft = anchorRect.left - left + anchorRect.width / 2 - 6;
    }
  }

  const availableHeight = viewportHeight - top - VIEWPORT_MARGIN;
  const maxHeight = Math.max(180, Math.min(POPOVER_MAX_HEIGHT, availableHeight));
  const clampedCaretLeft = Math.min(Math.max(caretLeft, 16), Math.max(16, width - 28));

  return { top, left, width, maxHeight, caretLeft: clampedCaretLeft };
}

export default function FiltersPanel({
  anchorRef = null,
  appliedFilters = DEFAULT_FILTERS,
  tags = [],
  tagsLoading = false,
  tagsError = "",
  onClose = () => {},
  onApply = () => {},
  onClearAll = () => {},
  onRemoveAppliedFilter = () => {},
}) {
  const [draftFilters, setDraftFilters] = useState(() => normalizeFilters(appliedFilters));
  const [savedSearchName, setSavedSearchName] = useState("");
  const [savedSearches, setSavedSearches] = useState(readSavedSearches);
  const [position, setPosition] = useState(() => ({
    top: VIEWPORT_MARGIN,
    left: VIEWPORT_MARGIN,
    width: POPOVER_WIDTH,
    maxHeight: POPOVER_MAX_HEIGHT,
    caretLeft: 28,
  }));

  const popoverRef = useRef(null);
  const closeButtonRef = useRef(null);
  const previousFocusRef = useRef(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Keep the popover anchored below the Filter button as the viewport changes.
  useLayoutEffect(() => {
    function updatePosition() {
      setPosition(calculatePosition(anchorRef?.current));
    }

    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition);
    };
  }, [anchorRef]);

  // Lock background scrolling, move focus into the popover, close on Escape,
  // keep Tab inside the popover, and restore focus + scroll on close.
  useEffect(() => {
    previousFocusRef.current = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;

      const popover = popoverRef.current;
      if (!popover) return;

      const focusable = Array.from(
        popover.querySelectorAll(
          'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (focusable.length === 0) {
        event.preventDefault();
        popover.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      const previous = previousFocusRef.current;
      if (previous && typeof previous.focus === "function") previous.focus();
    };
  }, []);

  const dateErrors = useMemo(() => getDateErrors(draftFilters), [draftFilters]);
  const hasDateErrors = Boolean(dateErrors.created || dateErrors.edited);
  const activeChips = useMemo(() => getActiveFilterChips(appliedFilters, tags), [appliedFilters, tags]);
  const canSaveSearch = savedSearchName.trim().length > 0 && !hasDateErrors;

  function updateFilter(key, value) {
    setDraftFilters((current) => ({ ...current, [key]: value }));
  }

  function toggleDraftTag(tagId) {
    setDraftFilters((current) => {
      const selected = current.tagIds.includes(tagId);
      const nextIds = selected
        ? current.tagIds.filter((id) => id !== tagId)
        : [...current.tagIds, tagId];
      return { ...current, tagIds: normalizeFilters({ ...current, tagIds: nextIds }).tagIds };
    });
  }

  function handleApply() {
    if (hasDateErrors) return;
    onApply(normalizeFilters(draftFilters));
  }

  function handleClearAll() {
    setDraftFilters({ ...DEFAULT_FILTERS });
    onClearAll();
  }

  function handleRemoveChip(key) {
    setDraftFilters((current) => removeFilterFrom(current, key));
    onRemoveAppliedFilter(key);
  }

  function handleSaveSearch(event) {
    event.preventDefault();
    const name = savedSearchName.trim();
    if (!name || hasDateErrors) return;

    const filters = normalizeFilters(draftFilters);
    const existingIndex = savedSearches.findIndex((item) => item.name.toLowerCase() === name.toLowerCase());
    let next;

    if (existingIndex >= 0) {
      next = savedSearches.map((item, index) =>
        index === existingIndex ? { ...item, name, filters } : item,
      );
    } else {
      next = [
        ...savedSearches,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          name,
          filters,
        },
      ];
    }

    setSavedSearches(next);
    persistSavedSearches(next);
    setSavedSearchName("");
  }

  function handleRemoveSavedSearch(id) {
    const next = savedSearches.filter((item) => item.id !== id);
    setSavedSearches(next);
    persistSavedSearches(next);
  }

  function handleApplySavedSearch(preset) {
    const filters = normalizeFilters(preset.filters);
    setDraftFilters(filters);
    onApply(filters);
  }

  return (
    <div className="filters-root">
      <div className="filters-overlay" role="presentation" onClick={() => onCloseRef.current()} />

      <aside
        ref={popoverRef}
        id="filters-panel"
        className="filters-popover"
        role="dialog"
        aria-modal="true"
        aria-labelledby="filters-panel-title"
        tabIndex={-1}
        style={{
          top: `${position.top}px`,
          left: `${position.left}px`,
          width: `${position.width}px`,
          maxHeight: `${position.maxHeight}px`,
          "--filter-caret-left": `${position.caretLeft}px`,
        }}
      >
        <header className="filters-popover__header">
          <h2 id="filters-panel-title">Filters</h2>
          <button
            ref={closeButtonRef}
            type="button"
            className="filters-popover__close"
            aria-label="Close filters"
            title="Close filters"
            onClick={() => onCloseRef.current()}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className="filters-popover__body">
          <section className="filters-section" aria-labelledby="filters-saved-title">
            <h3 id="filters-saved-title">Saved Searches</h3>
            <form className="saved-search__form" onSubmit={handleSaveSearch}>
              <div className="saved-search__row">
                <input
                  id="saved-search-name"
                  type="text"
                  placeholder="Name this search"
                  aria-label="Search name"
                  autoComplete="off"
                  value={savedSearchName}
                  onChange={(event) => setSavedSearchName(event.target.value)}
                />
                <button
                  type="submit"
                  className="saved-search__save"
                  aria-label="Save search"
                  title="Save search"
                  disabled={!canSaveSearch}
                >
                  <Save size={16} aria-hidden="true" />
                </button>
              </div>
            </form>

            {savedSearches.length > 0 ? (
              <ul className="saved-search__list">
                {savedSearches.map((preset) => (
                  <li className="saved-search" key={preset.id}>
                    <button
                      type="button"
                      className={`saved-search__apply${
                        areFiltersEqual(preset.filters, appliedFilters) ? " saved-search__apply--active" : ""
                      }`}
                      onClick={() => handleApplySavedSearch(preset)}
                    >
                      <span className="saved-search__name">{preset.name}</span>
                      <span className="saved-search__summary">{summarizeFilters(preset.filters, tags)}</span>
                    </button>
                    <button
                      type="button"
                      className="saved-search__remove"
                      aria-label={`Remove saved search ${preset.name}`}
                      title="Remove saved search"
                      onClick={() => handleRemoveSavedSearch(preset.id)}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="filters-popover__empty">No saved searches yet.</p>
            )}
          </section>

          <section className="filters-section">
            <div className="filters-selects">
              <div className="filters-field">
                <label htmlFor="filter-status">Status</label>
                <select
                  id="filter-status"
                  value={draftFilters.status}
                  onChange={(event) => updateFilter("status", event.target.value)}
                >
                  {STATUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="filters-field">
                <label htmlFor="filter-category">Category</label>
                <select
                  id="filter-category"
                  value={draftFilters.category}
                  onChange={(event) => updateFilter("category", event.target.value)}
                >
                  <option value="">All categories</option>
                  {CATEGORIES.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          <section className="filters-section" aria-labelledby="filters-tags-title">
            <div className="filters-section__head">
              <h3 id="filters-tags-title">Tags</h3>
              <Link
                className="filters-manage-link"
                to="/tags"
                onClick={() => onCloseRef.current()}
              >
                Manage
              </Link>
            </div>
            {tagsLoading ? (
              <p className="filters-popover__empty">Loading tags...</p>
            ) : tagsError ? (
              <p className="filters-popover__empty">Could not load tags</p>
            ) : tags.length > 0 ? (
              <div className="filters-tags" role="group" aria-label="Filter by tags">
                {tags.map((tag) => {
                  const active = draftFilters.tagIds.includes(Number(tag.id));
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      className={`filter-tag${active ? " filter-tag--active" : ""}`}
                      aria-pressed={active}
                      onClick={() => toggleDraftTag(Number(tag.id))}
                    >
                      <span className={`tag-dot tag-dot--${tagTone(tag.id)}`} aria-hidden="true" />
                      <span className="filter-tag__name">{tag.name}</span>
                      {Number(tag.noteCount) > 0 ? (
                        <span className="filter-tag__count">{tag.noteCount}</span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="filters-popover__empty">No tags yet</p>
            )}
          </section>

          <section className="filters-section" aria-labelledby="filters-dates-title">
            <h3 id="filters-dates-title">Date Filters</h3>
            <div className="filters-dates">
              <fieldset className="filters-date-group">
                <legend>Created Date</legend>
                <div className="filters-date-grid">
                  <div className="filters-date-field">
                    <label htmlFor="filter-created-from">From</label>
                    <input
                      id="filter-created-from"
                      type="date"
                      aria-label="Created from"
                      value={draftFilters.createdFrom}
                      max={draftFilters.createdTo || undefined}
                      aria-invalid={Boolean(dateErrors.created)}
                      aria-describedby={dateErrors.created ? "filter-created-error" : undefined}
                      onChange={(event) => updateFilter("createdFrom", event.target.value)}
                    />
                  </div>
                  <div className="filters-date-field">
                    <label htmlFor="filter-created-to">To</label>
                    <input
                      id="filter-created-to"
                      type="date"
                      aria-label="Created to"
                      value={draftFilters.createdTo}
                      min={draftFilters.createdFrom || undefined}
                      aria-invalid={Boolean(dateErrors.created)}
                      aria-describedby={dateErrors.created ? "filter-created-error" : undefined}
                      onChange={(event) => updateFilter("createdTo", event.target.value)}
                    />
                  </div>
                </div>
                {dateErrors.created ? (
                  <p id="filter-created-error" className="field-error" role="alert">
                    {dateErrors.created}
                  </p>
                ) : null}
              </fieldset>

              <fieldset className="filters-date-group">
                <legend>Edited Date</legend>
                <div className="filters-date-grid">
                  <div className="filters-date-field">
                    <label htmlFor="filter-edited-from">From</label>
                    <input
                      id="filter-edited-from"
                      type="date"
                      aria-label="Edited from"
                      value={draftFilters.editedFrom}
                      max={draftFilters.editedTo || undefined}
                      aria-invalid={Boolean(dateErrors.edited)}
                      aria-describedby={dateErrors.edited ? "filter-edited-error" : undefined}
                      onChange={(event) => updateFilter("editedFrom", event.target.value)}
                    />
                  </div>
                  <div className="filters-date-field">
                    <label htmlFor="filter-edited-to">To</label>
                    <input
                      id="filter-edited-to"
                      type="date"
                      aria-label="Edited to"
                      value={draftFilters.editedTo}
                      min={draftFilters.editedFrom || undefined}
                      aria-invalid={Boolean(dateErrors.edited)}
                      aria-describedby={dateErrors.edited ? "filter-edited-error" : undefined}
                      onChange={(event) => updateFilter("editedTo", event.target.value)}
                    />
                  </div>
                </div>
                {dateErrors.edited ? (
                  <p id="filter-edited-error" className="field-error" role="alert">
                    {dateErrors.edited}
                  </p>
                ) : null}
              </fieldset>
            </div>
          </section>

          <section className="filters-section" aria-labelledby="filters-active-title">
            <h3 id="filters-active-title">Active Filters</h3>
            {activeChips.length > 0 ? (
              <ul className="filters-chips" aria-label="Active filters">
                {activeChips.map((chip) => (
                  <li className="filter-chip" key={chip.key}>
                    <span>{chip.label}</span>
                    <button
                      type="button"
                      className="filter-chip__remove"
                      aria-label={`Remove ${chip.label} filter`}
                      onClick={() => handleRemoveChip(chip.key)}
                    >
                      <X size={13} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="filters-popover__empty">No active filters</p>
            )}
          </section>
        </div>

        <footer className="filters-popover__footer">
          <button type="button" className="filters-popover__clear" onClick={handleClearAll}>
            Clear All
          </button>
          <button type="button" className="filters-popover__apply" onClick={handleApply} disabled={hasDateErrors}>
            Apply
          </button>
        </footer>
      </aside>
    </div>
  );
}
