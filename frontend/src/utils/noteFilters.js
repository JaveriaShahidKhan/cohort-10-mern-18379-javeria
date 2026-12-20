import { CATEGORIES } from "../constants/categories";
import stripHtml from "./stripHtml";

// Filters supported by the note model: pinned state, category, tags, created
// date and edited (updated) date. Archive and trash are separate collections
// rather than filters inside All Notes.
export const DEFAULT_FILTERS = Object.freeze({
  status: "",
  category: "",
  tagIds: Object.freeze([]),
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

export function normalizeTagIds(value) {
  if (!Array.isArray(value)) return [];
  const ids = [];
  for (const raw of value) {
    const id = Number(raw);
    if (Number.isInteger(id) && id > 0 && !ids.includes(id)) ids.push(id);
  }
  return ids.sort((first, second) => first - second);
}

export function parseTagIdsParam(value) {
  if (!value) return [];
  return normalizeTagIds(String(value).split(",").map((part) => part.trim()).filter(Boolean));
}

export function normalizeFilters(filters) {
  const source = filters && typeof filters === "object" ? filters : {};
  return {
    status: source.status === "pinned" || source.status === "unpinned" ? source.status : "",
    category: CATEGORIES.includes(source.category) ? source.category : "",
    tagIds: normalizeTagIds(source.tagIds),
    createdFrom: normalizeDate(source.createdFrom),
    createdTo: normalizeDate(source.createdTo),
    editedFrom: normalizeDate(source.editedFrom),
    editedTo: normalizeDate(source.editedTo),
  };
}

export function areFiltersEqual(first, second) {
  const a = normalizeFilters(first);
  const b = normalizeFilters(second);
  return FILTER_KEYS.every((key) => {
    if (key === "tagIds") return a.tagIds.join(",") === b.tagIds.join(",");
    return a[key] === b[key];
  });
}

export function countActiveFilters(filters) {
  const normalized = normalizeFilters(filters);
  return FILTER_KEYS.reduce((count, key) => {
    if (key === "tagIds") return count + normalized.tagIds.length;
    return count + (normalized[key] ? 1 : 0);
  }, 0);
}

export function removeFilterFrom(filters, key) {
  const next = normalizeFilters(filters);
  if (key.startsWith("tag:")) {
    const tagId = Number(key.slice(4));
    next.tagIds = next.tagIds.filter((id) => id !== tagId);
    return next;
  }
  if (Object.prototype.hasOwnProperty.call(next, key)) {
    next[key] = key === "tagIds" ? [] : "";
  }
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

export function getActiveFilterChips(filters, tags = []) {
  const f = normalizeFilters(filters);
  const chips = [];
  const tagNames = new Map((Array.isArray(tags) ? tags : []).map((tag) => [Number(tag.id), tag.name]));

  if (f.status) {
    chips.push({ key: "status", label: `Status: ${f.status === "pinned" ? "Pinned" : "Unpinned"}` });
  }
  if (f.category) chips.push({ key: "category", label: `Category: ${f.category}` });
  for (const tagId of f.tagIds) {
    const name = tagNames.get(tagId);
    chips.push({ key: `tag:${tagId}`, label: `Tag: ${name ?? `#${tagId}`}` });
  }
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

    // Multiple selected tags use OR (any selected tag), and every note is
    // tested once so a note with several matching tags is never duplicated.
    if (f.tagIds.length > 0) {
      const noteTagIds = new Set((note.tags || []).map((tag) => Number(tag.id)));
      if (!f.tagIds.some((tagId) => noteTagIds.has(tagId))) return false;
    }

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
