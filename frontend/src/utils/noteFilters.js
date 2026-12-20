import { CATEGORIES } from "../constants/categories";
import stripHtml from "./stripHtml";

// Filters supported by the note model: pinned state, category, created date and
// edited (updated) date. Tags are not part of the data model; archive and
// trash are separate collections rather than filters inside All Notes.
export const DEFAULT_FILTERS = Object.freeze({
  status: "",
  category: "",
  createdFrom: "",
  createdTo: "",
  editedFrom: "",
  editedTo: "",
});

export const FILTER_KEYS = Object.keys(DEFAULT_FILTERS);
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function normalizeDate(value) {
  return typeof value === "string" && DATE_PATTERN.test(value) ? value : "";
}

export function normalizeFilters(filters) {
  const source = filters && typeof filters === "object" ? filters : {};
  return {
    status: source.status === "pinned" || source.status === "unpinned" ? source.status : "",
    category: CATEGORIES.includes(source.category) ? source.category : "",
    createdFrom: normalizeDate(source.createdFrom),
    createdTo: normalizeDate(source.createdTo),
    editedFrom: normalizeDate(source.editedFrom),
    editedTo: normalizeDate(source.editedTo),
  };
}

export function areFiltersEqual(first, second) {
  const a = normalizeFilters(first);
  const b = normalizeFilters(second);
  return FILTER_KEYS.every((key) => a[key] === b[key]);
}

export function countActiveFilters(filters) {
  const normalized = normalizeFilters(filters);
  return FILTER_KEYS.filter((key) => Boolean(normalized[key])).length;
}

export function removeFilterFrom(filters, key) {
  const next = normalizeFilters(filters);
  if (Object.prototype.hasOwnProperty.call(next, key)) next[key] = "";
  return next;
}

export function getDateErrors(filters) {
  const normalized = normalizeFilters(filters);
  const errors = {};

  if (normalized.createdFrom && normalized.createdTo && normalized.createdFrom > normalized.createdTo) {
    errors.created = "Created start date must be on or before the end date.";
  }
  if (normalized.editedFrom && normalized.editedTo && normalized.editedFrom > normalized.editedTo) {
    errors.edited = "Edited start date must be on or before the end date.";
  }

  return errors;
}

export function formatFilterDate(value) {
  if (!DATE_PATTERN.test(value ?? "")) return value ?? "";
  const [year, month, day] = value.split("-");
  return `${month}/${day}/${year}`;
}

// Local calendar date (YYYY-MM-DD) for a note timestamp, matching what a
// native <input type="date"> stores and displays.
export function toDateInputValue(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getActiveFilterChips(filters) {
  const f = normalizeFilters(filters);
  const chips = [];

  if (f.status) {
    chips.push({ key: "status", label: `Status: ${f.status === "pinned" ? "Pinned" : "Unpinned"}` });
  }
  if (f.category) chips.push({ key: "category", label: `Category: ${f.category}` });
  if (f.createdFrom) chips.push({ key: "createdFrom", label: `Created from ${formatFilterDate(f.createdFrom)}` });
  if (f.createdTo) chips.push({ key: "createdTo", label: `Created to ${formatFilterDate(f.createdTo)}` });
  if (f.editedFrom) chips.push({ key: "editedFrom", label: `Edited from ${formatFilterDate(f.editedFrom)}` });
  if (f.editedTo) chips.push({ key: "editedTo", label: `Edited to ${formatFilterDate(f.editedTo)}` });

  return chips;
}

export function filterNotes(notes, { search = "", filters = DEFAULT_FILTERS } = {}) {
  const f = normalizeFilters(filters);
  const term = String(search ?? "").trim().toLowerCase();

  return notes.filter((note) => {
    if (f.status === "pinned" && !note.pinned) return false;
    if (f.status === "unpinned" && note.pinned) return false;
    if (f.category && note.category !== f.category) return false;

    if (term) {
      const title = String(note.title ?? "").toLowerCase();
      const content = stripHtml(note.content, Infinity).toLowerCase();
      if (!title.includes(term) && !content.includes(term)) return false;
    }

    const created = toDateInputValue(note.createdAt);
    if (f.createdFrom && (!created || created < f.createdFrom)) return false;
    if (f.createdTo && (!created || created > f.createdTo)) return false;

    const edited = toDateInputValue(note.updatedAt);
    if (f.editedFrom && (!edited || edited < f.editedFrom)) return false;
    if (f.editedTo && (!edited || edited > f.editedTo)) return false;

    return true;
  });
}
