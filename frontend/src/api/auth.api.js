import api from "./axiosInstance";

export async function signup({ name, email, password }) {
  const response = await api.post("/auth/signup", { name, email, password });
  return response.data.data.user;
}

export async function login({ email, password }) {
  const response = await api.post("/auth/login", { email, password });
  return response.data.data;
}

export async function getMe() {
  const response = await api.get("/auth/me");
  return response.data.data;
}

export async function forgotPassword(email) {
  const response = await api.post("/auth/forgot-password", { email });
  return response.data;
}

export async function resetPassword({ token, password }) {
  const response = await api.post("/auth/reset-password", { token, password });
  return response.data;
}
