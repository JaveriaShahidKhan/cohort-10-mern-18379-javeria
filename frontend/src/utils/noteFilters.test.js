import { describe, expect, test } from "vitest";
import {
  DEFAULT_FILTERS,
  countActiveFilters,
  filterNotes,
  getActiveFilterChips,
  normalizeFilters,
  parseTagIdsParam,
  removeFilterFrom,
} from "./noteFilters";

const notes = [
  { id: 1, title: "Work plan", content: "<p>alpha</p>", category: "Work", tags: [{ id: 2, name: "Urgent" }] },
  {
    id: 2,
    title: "Grocery list",
    content: "<p>milk</p>",
    category: "Personal",
    tags: [
      { id: 1, name: "Home" },
      { id: 2, name: "Urgent" },
    ],
  },
  { id: 3, title: "No tags", content: "<p>beta</p>", category: "Study", tags: [] },
];

describe("tag filters", () => {
  test("normalizes, parses and deduplicates tag ids", () => {
    expect(parseTagIdsParam("2,1,2,abc,0")).toEqual([1, 2]);
    expect(normalizeFilters({ tagIds: [3, "1", 3] }).tagIds).toEqual([1, 3]);
  });

  test("filters by any selected tag without duplicating notes", () => {
    const filtered = filterNotes(notes, {
      filters: { ...DEFAULT_FILTERS, tagIds: [1, 2] },
    });
    expect(filtered.map((note) => note.id)).toEqual([1, 2]);
  });

  test("combines tag, category and search filters", () => {
    const filtered = filterNotes(notes, {
      search: "alpha",
      filters: { ...DEFAULT_FILTERS, tagIds: [2], category: "Work" },
    });
    expect(filtered.map((note) => note.id)).toEqual([1]);
  });

  test("removes individual tag filter chips and counts them", () => {
    const filters = normalizeFilters({ ...DEFAULT_FILTERS, tagIds: [1, 2] });
    expect(countActiveFilters(filters)).toBe(2);
    const chips = getActiveFilterChips(filters, [
      { id: 1, name: "Home" },
      { id: 2, name: "Urgent" },
    ]);
    expect(chips.map((chip) => chip.key)).toEqual(["tag:1", "tag:2"]);
    expect(removeFilterFrom(filters, "tag:1").tagIds).toEqual([2]);
  });
});
