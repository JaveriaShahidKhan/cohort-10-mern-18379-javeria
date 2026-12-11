// Same-origin by default: nginx (production) and the Vite dev proxy both
// forward /api to the backend, so no host URL or CORS is needed in a browser.
const BASE_URL = import.meta.env.VITE_API_URL ?? "";

async function request(path, options = {}) {
  const response = await fetch(`${BASE_URL}/api${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });

  if (response.status === 204) return null;

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message =
      body.errors?.join(", ") ??
      body.error ??
      `Request failed with status ${response.status}`;
    throw new Error(message);
  }
  return body;
}

export const api = {
  health: () => request("/health"),
  listTasks: () => request("/tasks"),
  createTask: (title) =>
    request("/tasks", { method: "POST", body: JSON.stringify({ title }) }),
  toggleTask: (task) =>
    request(`/tasks/${task.id}`, {
      method: "PUT",
      body: JSON.stringify({ completed: !task.completed }),
    }),
  deleteTask: (id) => request(`/tasks/${id}`, { method: "DELETE" }),
};
