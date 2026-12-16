import api from "./axiosInstance";

export async function getNotes(search) {
  const response = await api.get("/notes", { params: search ? { search } : {} });
  return response.data.data.notes;
}

export async function getNote(id) {
  const response = await api.get(`/notes/${id}`);
  return response.data.data.note;
}

export async function createNote({ title, content }) {
  const response = await api.post("/notes", { title, content });
  return response.data.data.note;
}

export async function updateNote(id, { title, content }) {
  const response = await api.put(`/notes/${id}`, { title, content });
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
