import { sortNotesBy } from "./sortNotes";

function viewedTime(note) {
  const value = note.lastViewedAt ? new Date(note.lastViewedAt).getTime() : 0;
  return Number.isNaN(value) ? 0 : value;
}

// Recent Notes defaults to last-viewed order regardless of pin state; the other
// modes reuse the same date sorting rules as All Notes.
export default function sortRecentNotes(notes, sortBy = "viewed") {
  if (sortBy === "viewed") {
    return [...notes].sort((a, b) => viewedTime(b) - viewedTime(a) || (b.id ?? 0) - (a.id ?? 0));
  }
  if (sortBy === "viewed-asc") {
    return [...notes].sort((a, b) => viewedTime(a) - viewedTime(b) || (a.id ?? 0) - (b.id ?? 0));
  }
  if (sortBy === "updated" || sortBy === "oldest") {
    return sortNotesBy(notes, sortBy);
  }
  return sortNotesBy(notes, "oldest");
}
