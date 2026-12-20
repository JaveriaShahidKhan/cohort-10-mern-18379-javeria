import { describe, expect, test } from "vitest";
import sortRecentNotes from "./sortRecentNotes";

const notes = [
  {
    id: 1,
    createdAt: "2026-12-10T10:00:00.000Z",
    updatedAt: "2026-12-15T10:00:00.000Z",
    lastViewedAt: "2026-12-20T12:00:00.000Z",
  },
  {
    id: 2,
    createdAt: "2026-12-11T10:00:00.000Z",
    updatedAt: "2026-12-16T10:00:00.000Z",
    lastViewedAt: "2026-12-20T10:00:00.000Z",
  },
  {
    id: 3,
    createdAt: "2026-12-12T10:00:00.000Z",
    updatedAt: "2026-12-14T10:00:00.000Z",
    lastViewedAt: "2026-12-20T11:00:00.000Z",
  },
];

describe("sortRecentNotes", () => {
  test("defaults to most recently viewed order and does not mutate the input", () => {
    const result = sortRecentNotes(notes);
    expect(result.map((note) => note.id)).toEqual([1, 3, 2]);
    expect(notes.map((note) => note.id)).toEqual([1, 2, 3]);
  });

  test("supports least recently viewed, recently updated and oldest first", () => {
    expect(sortRecentNotes(notes, "viewed-asc").map((note) => note.id)).toEqual([2, 3, 1]);
    expect(sortRecentNotes(notes, "updated").map((note) => note.id)).toEqual([2, 1, 3]);
    expect(sortRecentNotes(notes, "oldest").map((note) => note.id)).toEqual([1, 2, 3]);
  });

  test("handles missing or invalid timestamps safely and breaks ties by id", () => {
    const result = sortRecentNotes(
      [
        { id: 4, lastViewedAt: "not-a-date" },
        { id: 5, lastViewedAt: "2026-12-20T12:00:00.000Z" },
        { id: 6, lastViewedAt: "2026-12-20T12:00:00.000Z" },
      ],
      "viewed",
    );
    expect(result.map((note) => note.id)).toEqual([6, 5, 4]);
  });
});
