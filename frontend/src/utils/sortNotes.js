// Mirrors the server order (pinned first, then most recently updated) so a pin
// toggle can update the list in place without refetching.
export default function sortNotes(notes) {
  return [...notes].sort((first, second) => {
    const pinnedDelta = Number(Boolean(second.pinned)) - Number(Boolean(first.pinned));
    if (pinnedDelta !== 0) return pinnedDelta;

    const updatedDelta = new Date(second.updatedAt) - new Date(first.updatedAt);
    if (updatedDelta !== 0) return updatedDelta;

    // updatedAt is stored with second precision; id keeps ties deterministic.
    return second.id - first.id;
  });
}
