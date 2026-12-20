import api from "./axiosInstance";

export async function getTags(search) {
  const params = {};
  if (search) params.search = search;
  const response = await api.get("/tags", { params });
  return response.data.data.tags;
}

export async function createTag(name) {
  const response = await api.post("/tags", { name });
  return response.data.data.tag;
}

export async function renameTag(id, name) {
  const response = await api.patch(`/tags/${id}`, { name });
  return response.data.data.tag;
}

export async function deleteTag(id) {
  const response = await api.delete(`/tags/${id}`);
  return response.data.data.id;
}
