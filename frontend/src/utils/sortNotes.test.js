import { describe, expect, test } from "vitest";
import sortNotes, { sortNotesBy } from "./sortNotes";

describe("sortNotes", () => {
  test("puts pinned notes first, newest update first inside each group", () => {
    const notes = [
      { id: 1, pinned: false, updatedAt: "2026-12-15T10:00:00.000Z" },
      { id: 2, pinned: true, updatedAt: "2026-12-14T10:00:00.000Z" },
      { id: 3, pinned: false, updatedAt: "2026-12-15T12:00:00.000Z" },
      { id: 4, pinned: true, updatedAt: "2026-12-15T09:00:00.000Z" },
    ];

    expect(sortNotes(notes).map((note) => note.id)).toEqual([4, 2, 3, 1]);
  });

  test("breaks equal updatedAt ties by newest id first", () => {
    const stamp = "2026-12-15T10:00:00.000Z";
    const notes = [
      { id: 7, pinned: false, updatedAt: stamp },
      { id: 9, pinned: false, updatedAt: stamp },
      { id: 8, pinned: true, updatedAt: stamp },
    ];

    expect(sortNotes(notes).map((note) => note.id)).toEqual([8, 9, 7]);
  });

  test("returns a new array instead of mutating the input", () => {
    const notes = [{ id: 1, pinned: false, updatedAt: "2026-12-15T10:00:00.000Z" }];

    const result = sortNotes(notes);

    expect(result).not.toBe(notes);
    expect(result).toHaveLength(1);
  });
});

describe("sortNotesBy", () => {
  const notes = [
    {
      id: 1,
      title: "Beta",
      pinned: false,
      createdAt: "2026-12-10T10:00:00.000Z",
      updatedAt: "2026-12-15T10:00:00.000Z",
    },
    {
      id: 2,
      title: "alpha",
      pinned: true,
      createdAt: "2026-12-14T10:00:00.000Z",
      updatedAt: "2026-12-14T10:00:00.000Z",
    },
    {
      id: 3,
      title: "Gamma",
      pinned: false,
      createdAt: "2026-12-01T10:00:00.000Z",
      updatedAt: "2026-12-05T10:00:00.000Z",
    },
    {
      id: 4,
      title: "Delta",
      pinned: false,
      createdAt: "2026-12-12T10:00:00.000Z",
      updatedAt: "2026-12-16T10:00:00.000Z",
    },
  ];

  test("sorts by most recently updated by default", () => {
    expect(sortNotesBy(notes).map((note) => note.id)).toEqual([4, 1, 2, 3]);
  });

  test("sorts by most recently created", () => {
    expect(sortNotesBy(notes, "created").map((note) => note.id)).toEqual([2, 4, 1, 3]);
  });

  test("supports the newest alias for most recently created", () => {
    expect(sortNotesBy(notes, "newest").map((note) => note.id)).toEqual([2, 4, 1, 3]);
  });

  test("sorts least recently updated first", () => {
    expect(sortNotesBy(notes, "least-updated").map((note) => note.id)).toEqual([3, 2, 1, 4]);
  });

  test("sorts oldest created notes first", () => {
    expect(sortNotesBy(notes, "oldest").map((note) => note.id)).toEqual([3, 1, 4, 2]);
  });

  test("sorts alphabetically case-insensitively", () => {
    expect(sortNotesBy(notes, "alpha").map((note) => note.title)).toEqual([
      "alpha",
      "Beta",
      "Delta",
      "Gamma",
    ]);
  });

  test("does not mutate the input array", () => {
    const result = sortNotesBy(notes, "alpha");
    expect(result).not.toBe(notes);
    expect(notes.map((note) => note.id)).toEqual([1, 2, 3, 4]);
  });

  test("sorts by archive and trash timestamps in both directions", () => {
    const managed = [
      { id: 1, archivedAt: "2026-12-18T10:00:00.000Z", trashedAt: "2026-12-18T10:00:00.000Z" },
      { id: 2, archivedAt: "2026-12-20T10:00:00.000Z", trashedAt: "2026-12-20T10:00:00.000Z" },
      { id: 3, archivedAt: "2026-12-19T10:00:00.000Z", trashedAt: "2026-12-19T10:00:00.000Z" },
    ];

    expect(sortNotesBy(managed, "archived").map((note) => note.id)).toEqual([2, 3, 1]);
    expect(sortNotesBy(managed, "archived-oldest").map((note) => note.id)).toEqual([1, 3, 2]);
    expect(sortNotesBy(managed, "trashed").map((note) => note.id)).toEqual([2, 3, 1]);
    expect(sortNotesBy(managed, "trashed-oldest").map((note) => note.id)).toEqual([1, 3, 2]);
  });
});
