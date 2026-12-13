import api from "./client.js";

export const getCurrentUser = async () => {
  const response = await api.get("/auth/me");
  return response.data.data.user;
};

export const loginUser = async (credentials) => {
  const response = await api.post("/auth/login", credentials);
  return response.data.data.user;
};

export const registerUser = async (details) => {
  const response = await api.post("/auth/register", details);
  return response.data.data.user;
};

export const logoutUser = async () => {
  await api.post("/auth/logout");
};
