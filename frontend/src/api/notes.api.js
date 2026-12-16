import api from "./axiosInstance";

export async function getNotes(search, category) {
  const params = {};
  if (search) params.search = search;
  if (category) params.category = category;
  const response = await api.get("/notes", { params });
  return response.data.data.notes;
}

export async function getNote(id) {
  const response = await api.get(`/notes/${id}`);
  return response.data.data.note;
}

export async function createNote({ title, content, category }) {
  const response = await api.post("/notes", { title, content, category });
  return response.data.data.note;
}

export async function updateNote(id, { title, content, category }) {
  const response = await api.put(`/notes/${id}`, { title, content, category });
  return response.data.data.note;
}

export async function deleteNote(id) {
  await api.delete(`/notes/${id}`);
  return id;
}

export async function setNotePinned(id, pinned) {
  const response = await api.patch(`/notes/${id}/pin`, { pinned });
  return response.data.data.note;
}

export async function getNotesStats() {
  const response = await api.get("/notes/stats");
  return response.data.data.stats;
}
