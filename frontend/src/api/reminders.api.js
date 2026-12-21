import api from "./axiosInstance";

export async function getReminders(params = {}) {
  const response = await api.get("/reminders", { params });
  return response.data.data.reminders;
}

export async function getRemindersOverview(params = {}) {
  const response = await api.get("/reminders/overview", { params });
  return response.data.data;
}

export async function getReminder(id) {
  const response = await api.get(`/reminders/${id}`);
  return response.data.data.reminder;
}

export async function createReminder(payload) {
  const response = await api.post("/reminders", payload);
  return response.data.data.reminder;
}

export async function updateReminder(id, payload) {
  const response = await api.put(`/reminders/${id}`, payload);
  return response.data.data.reminder;
}

export async function deleteReminder(id) {
  await api.delete(`/reminders/${id}`);
  return id;
}

export async function setReminderCompleted(id, completed) {
  const response = await api.patch(`/reminders/${id}/complete`, { completed });
  return response.data.data;
}

export async function reopenReminder(id) {
  const response = await api.patch(`/reminders/${id}/complete`, { completed: false });
  return response.data.data;
}

export async function snoozeReminder(id, minutes) {
  const response = await api.patch(`/reminders/${id}/snooze`, { minutes });
  return response.data.data.reminder;
}
