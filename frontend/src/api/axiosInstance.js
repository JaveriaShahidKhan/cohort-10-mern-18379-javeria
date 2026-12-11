import axios from "axios";

export const TOKEN_KEY = "notes.token";
export const USER_KEY = "notes.user";

// Same-origin by default: nginx (or the Vite dev proxy) forwards /api to the API,
// so the bundle never carries an absolute host URL. VITE_API_URL exists only for a
// build that is served from somewhere else.
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  timeout: 15000,
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

// A 401 from anywhere means the session is gone: drop it and let AuthContext react.
// Login and signup are excluded - there a 401 is "wrong password", not a dead token.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url ?? "";
    const isCredentialCheck = url.includes("/auth/login") || url.includes("/auth/signup");

    if (error.response?.status === 401 && !isCredentialCheck) {
      clearSession();
      window.dispatchEvent(new Event("auth:logout"));
    }

    return Promise.reject(error);
  },
);

export function apiErrorMessage(error) {
  if (error?.response?.data?.message) return error.response.data.message;
  if (error?.code === "ERR_NETWORK" || error?.message === "Network Error") {
    return "Cannot reach the API right now. Please try again.";
  }
  return "Something went wrong. Please try again.";
}

export default api;
