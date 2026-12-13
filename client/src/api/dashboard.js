import api from "./client.js";

export const getDashboard = async () => {
  const response = await api.get("/dashboard");
  return response.data.data;
};
