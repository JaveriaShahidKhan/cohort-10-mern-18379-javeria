import { describe, expect, test } from "vitest";
import sortNotes from "./sortNotes";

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
