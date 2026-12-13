import api from "./client.js";

export const getProfile = async () => {
  const response = await api.get("/users/me");
  return response.data.data.user;
};

export const updateProfile = async (details) => {
  const response = await api.patch("/users/me", details);
  return response.data.data.user;
};

export const changePassword = async (details) => {
  const response = await api.patch("/users/me/password", details);
  return response.data.data.user;
};
