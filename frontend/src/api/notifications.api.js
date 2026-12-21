import api from "./axiosInstance";

export async function getNotifications({ unread = false, limit = 50 } = {}) {
  const params = { limit };
  if (unread) params.unread = "true";
  const response = await api.get("/notifications", { params });
  return response.data.data;
}

export async function markNotificationRead(id) {
  const response = await api.patch(`/notifications/${id}/read`);
  return response.data.data.notification;
}

export async function markAllNotificationsRead() {
  const response = await api.post("/notifications/read-all");
  return response.data.data;
}

export async function getNotificationPreferences() {
  const response = await api.get("/notifications/preferences");
  return response.data.data.preferences;
}

export async function updateNotificationPreferences(payload) {
  const response = await api.patch("/notifications/preferences", payload);
  return response.data.data.preferences;
}
