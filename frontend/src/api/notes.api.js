import api from "./axiosInstance";

export async function getNotes(search, category, tagIds) {
  const params = {};
  if (search) params.search = search;
  if (category) params.category = category;
  if (Array.isArray(tagIds) && tagIds.length > 0) params.tagIds = tagIds.join(",");
  const response = await api.get("/notes", { params });
  return response.data.data.notes;
}

export async function getArchivedNotes(search, category) {
  const params = {};
  if (search) params.search = search;
  if (category) params.category = category;
  const response = await api.get("/notes/archive", { params });
  return response.data.data.notes;
}

export async function getTrashedNotes(search, category) {
  const params = {};
  if (search) params.search = search;
  if (category) params.category = category;
  const response = await api.get("/notes/trash", { params });
  return response.data.data.notes;
}

export async function getNote(id) {
  const response = await api.get(`/notes/${id}`);
  return response.data.data.note;
}

export async function createNote({ title, content, category, tagIds }) {
  const body = { title, content, category };
  if (Array.isArray(tagIds)) body.tagIds = tagIds;
  const response = await api.post("/notes", body);
  return response.data.data.note;
}

export async function updateNote(id, { title, content, category, tagIds }) {
  const body = { title, content, category };
  if (Array.isArray(tagIds)) body.tagIds = tagIds;
  const response = await api.put(`/notes/${id}`, body);
  return response.data.data.note;
}

// Kept for existing callers: the backend now moves the note to Trash.
export async function deleteNote(id) {
  await api.delete(`/notes/${id}`);
  return id;
}

export async function setNotePinned(id, pinned) {
  const response = await api.patch(`/notes/${id}/pin`, { pinned });
  return response.data.data.note;
}

export async function setNoteArchived(id, archived) {
  const response = await api.patch(`/notes/${id}/archive`, { archived });
  return response.data.data.note;
}

export async function trashNote(id) {
  const response = await api.patch(`/notes/${id}/trash`);
  return response.data.data.note;
}

export async function restoreNote(id) {
  const response = await api.patch(`/notes/${id}/restore`);
  return response.data.data.note;
}

export async function deleteNotePermanently(id) {
  await api.delete(`/notes/${id}/permanent`);
  return id;
}

export async function emptyTrash() {
  const response = await api.delete("/notes/trash");
  return response.data.data;
}

export async function bulkNotes(action, ids) {
  const response = await api.post("/notes/bulk", { action, ids });
  return response.data.data;
}

const MAX_IMPORT_NOTES = 500;
const MAX_IMPORT_FILE_BYTES = 2 * 1024 * 1024;

// Export returns a JSON blob response so the browser can trigger a download
// without putting the bearer token in a URL. Import sends only the notes array;
// the backend owns validation, sanitisation and ownership assignment.
export async function exportNotes() {
  const response = await api.get("/notes/export", { responseType: "blob" });
  return response;
}

export async function importNotes({ notes }) {
  const response = await api.post("/notes/import", { notes });
  return response.data.data;
}

export { MAX_IMPORT_NOTES, MAX_IMPORT_FILE_BYTES };

export async function getNotesStats() {
  const response = await api.get("/notes/stats");
  return response.data.data.stats;
}

export async function setNoteFavorite(id, favorite) {
  const response = await api.patch(`/notes/${id}/favorite`, { favorite });
  return response.data.data.note;
}

export async function getFavoriteNotes(search, category) {
  const params = {};
  if (search) params.search = search;
  if (category) params.category = category;
  const response = await api.get("/notes/favorites", { params });
  return response.data.data.notes;
}

export async function getRecentNotes(search, category) {
  const params = {};
  if (search) params.search = search;
  if (category) params.category = category;
  const response = await api.get("/notes/recent", { params });
  return response.data.data.notes;
}

export async function recordNoteView(id) {
  const response = await api.post(`/notes/${id}/view`);
  return response.data.data.view;
}

// Opening the same note twice in quick succession (React StrictMode remounts,
// retries, fast back/forward) should produce one tracking request. A later
// reopen after the short window records a fresh view and updates the timestamp.
const VIEW_DEDUPE_WINDOW_MS = 1500;
const viewRequests = new Map();

export function recordNoteViewOnce(id) {
  const key = String(id);
  const now = Date.now();
  const existing = viewRequests.get(key);
  if (existing && now - existing.at < VIEW_DEDUPE_WINDOW_MS) return existing.promise;

  const promise = recordNoteView(id);
  viewRequests.set(key, { at: now, promise });
  return promise;
}
