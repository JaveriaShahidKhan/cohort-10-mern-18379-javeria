import { useEffect, useMemo, useRef, useState } from "react";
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

function summarizeFilters(filters) {
  const chips = getActiveFilterChips(filters);
  return chips.length > 0 ? chips.map((chip) => chip.label).join(" · ") : "No filters";
}

export default function FiltersPanel({
  appliedFilters = DEFAULT_FILTERS,
  onClose = () => {},
  onApply = () => {},
  onClearAll = () => {},
  onRemoveAppliedFilter = () => {},
}) {
  const [draftFilters, setDraftFilters] = useState(() => normalizeFilters(appliedFilters));
  const [savedSearchName, setSavedSearchName] = useState("");
  const [savedSearches, setSavedSearches] = useState(readSavedSearches);

  const panelRef = useRef(null);
  const closeButtonRef = useRef(null);
  const previousFocusRef = useRef(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Lock background scrolling, move focus into the drawer, close on Escape,
  // keep Tab inside the panel, and restore focus + scroll on close.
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

      const panel = panelRef.current;
      if (!panel) return;

      const focusable = Array.from(
        panel.querySelectorAll(
          'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (focusable.length === 0) {
        event.preventDefault();
        panel.focus();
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
  const isDirty = useMemo(() => !areFiltersEqual(draftFilters, appliedFilters), [draftFilters, appliedFilters]);
  const activeChips = useMemo(() => getActiveFilterChips(appliedFilters), [appliedFilters]);
  const canSaveSearch = savedSearchName.trim().length > 0 && !hasDateErrors;

  function updateFilter(key, value) {
    setDraftFilters((current) => ({ ...current, [key]: value }));
  }

  function handleBackdropClick() {
    // With unsaved filter edits the backdrop does not close the drawer; use the
    // close button, Escape or Apply/Clear so the draft is handled deliberately.
    if (!isDirty) onCloseRef.current();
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
      <div className="filters-backdrop" role="presentation" onClick={handleBackdropClick} />

      <aside
        ref={panelRef}
        id="filters-panel"
        className="filters-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="filters-panel-title"
        tabIndex={-1}
      >
        <header className="filters-panel__header">
          <div>
            <h2 id="filters-panel-title">Filters</h2>
            <p className="filters-panel__subtitle">Narrow down your notebook</p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            className="filters-panel__close"
            aria-label="Close filters"
            onClick={() => onCloseRef.current()}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <div className="filters-panel__body">
          <section className="filters-section" aria-labelledby="filters-saved-title">
            <h3 id="filters-saved-title">Saved Searches</h3>
            <p className="filters-panel__hint">Save your frequently used filters for quick access.</p>
            <form className="saved-search__form" onSubmit={handleSaveSearch}>
              <label className="filters-panel__label" htmlFor="saved-search-name">
                Search name
              </label>
              <div className="saved-search__row">
                <input
                  id="saved-search-name"
                  type="text"
                  placeholder="Name this search"
                  autoComplete="off"
                  value={savedSearchName}
                  onChange={(event) => setSavedSearchName(event.target.value)}
                />
                <button type="submit" className="saved-search__save" disabled={!canSaveSearch}>
                  <Save size={15} aria-hidden="true" />
                  Save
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
                      <span className="saved-search__summary">{summarizeFilters(preset.filters)}</span>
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
              <p className="filters-panel__empty">No saved searches yet.</p>
            )}
          </section>

          <section className="filters-section">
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
          </section>

          <section className="filters-section" aria-labelledby="filters-tags-title">
            <h3 id="filters-tags-title">Tags</h3>
            <p className="filters-panel__empty">No tags yet</p>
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
                    <label htmlFor="filter-edited-from">Edited from</label>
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
                    <label htmlFor="filter-edited-to">Edited to</label>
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
              <p className="filters-panel__empty">No active filters</p>
            )}
          </section>
        </div>

        <footer className="filters-panel__footer">
          <button type="button" className="filters-panel__clear" onClick={handleClearAll}>
            Clear All Filters
          </button>
          <button type="button" className="filters-panel__apply" onClick={handleApply} disabled={hasDateErrors}>
            Apply Filters
          </button>
        </footer>
      </aside>
    </div>
  );
}
