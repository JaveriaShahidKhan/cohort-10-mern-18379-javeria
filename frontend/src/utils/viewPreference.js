export const NOTE_SORT_OPTIONS = [
  { value: "oldest", label: "Oldest First" },
  { value: "newest", label: "Newest First" },
  { value: "updated", label: "Recently Updated" },
  { value: "least-updated", label: "Least Recently Updated" },
];

export const RECENT_SORT_OPTIONS = [
  { value: "viewed", label: "Recently Viewed" },
  { value: "viewed-asc", label: "Least Recently Viewed" },
  { value: "updated", label: "Recently Updated" },
  { value: "oldest", label: "Oldest First" },
];

export const VIEW_OPTIONS = ["grid", "list"];

export function readStoredView(key, fallback = "grid") {
  try {
    const saved = localStorage.getItem(key);
    return VIEW_OPTIONS.includes(saved) ? saved : fallback;
  } catch {
    return fallback;
  }
}

export function persistView(key, view) {
  try {
    localStorage.setItem(key, view);
  } catch {
    // Storage can be unavailable (private mode); the view still works for the session.
  }
}
