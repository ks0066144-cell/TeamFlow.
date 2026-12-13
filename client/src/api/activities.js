import api from "./client.js";

export const getActivities = async (params = {}) => {
  const response = await api.get("/activities", { params });

  return {
    activities: response.data.data.activities,
    pagination: response.data.pagination,
  };
};
