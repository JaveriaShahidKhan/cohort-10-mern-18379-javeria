// Mirrors the server order (pinned first, then most recently updated) so a pin
// toggle can update the list in place without refetching. Used by the dashboard.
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

function timestamp(value) {
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? 0 : time;
}

// The All Notes page lets the visitor pick the order explicitly, so these sorts
// follow the chosen field directly (pins stay visible but do not override it).
// Values: oldest/newest (created), updated/least-updated (edited), alpha.
export function sortNotesBy(notes, sortBy = "updated") {
  const list = [...notes];

  switch (sortBy) {
    case "created":
    case "newest":
      return list.sort(
        (first, second) =>
          timestamp(second.createdAt) - timestamp(first.createdAt) || Number(second.id) - Number(first.id),
      );
    case "least-updated":
      return list.sort(
        (first, second) =>
          timestamp(first.updatedAt) - timestamp(second.updatedAt) || Number(first.id) - Number(second.id),
      );
    case "oldest":
      return list.sort(
        (first, second) =>
          timestamp(first.createdAt) - timestamp(second.createdAt) || Number(first.id) - Number(second.id),
      );
    case "alpha":
      return list.sort(
        (first, second) =>
          String(first.title ?? "").localeCompare(String(second.title ?? ""), undefined, {
            sensitivity: "base",
            numeric: true,
          }) ||
          timestamp(second.updatedAt) - timestamp(first.updatedAt) ||
          Number(second.id) - Number(first.id),
      );
    case "archived":
      return list.sort(
        (first, second) =>
          timestamp(second.archivedAt) - timestamp(first.archivedAt) || Number(second.id) - Number(first.id),
      );
    case "archived-oldest":
      return list.sort(
        (first, second) =>
          timestamp(first.archivedAt) - timestamp(second.archivedAt) || Number(first.id) - Number(second.id),
      );
    case "trashed":
      return list.sort(
        (first, second) =>
          timestamp(second.trashedAt) - timestamp(first.trashedAt) || Number(second.id) - Number(first.id),
      );
    case "trashed-oldest":
      return list.sort(
        (first, second) =>
          timestamp(first.trashedAt) - timestamp(second.trashedAt) || Number(first.id) - Number(second.id),
      );
    case "updated":
    default:
      return list.sort(
        (first, second) =>
          timestamp(second.updatedAt) - timestamp(first.updatedAt) || Number(second.id) - Number(first.id),
      );
  }
}
