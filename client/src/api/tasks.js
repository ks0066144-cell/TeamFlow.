import api from "./client.js";

export const getTasks = async (params = {}) => {
  const response = await api.get("/tasks", { params });

  return {
    tasks: response.data.data.tasks,
    pagination: response.data.pagination,
  };
};

export const getTask = async (taskId) => {
  const response = await api.get(`/tasks/${taskId}`);
  return response.data.data.task;
};

export const createTask = async (details) => {
  const response = await api.post("/tasks", details);
  return response.data.data.task;
};

export const updateTask = async (taskId, details) => {
  const response = await api.patch(`/tasks/${taskId}`, details);
  return response.data.data.task;
};

export const deleteTask = async (taskId) => {
  const response = await api.delete(`/tasks/${taskId}`);
  return response.data.data.deleted;
};
