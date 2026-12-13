import api from "./client.js";

export const getProjects = async (params = {}) => {
  const response = await api.get("/projects", { params });

  return {
    projects: response.data.data.projects,
    pagination: response.data.pagination,
  };
};

export const getProject = async (projectId) => {
  const response = await api.get(`/projects/${projectId}`);
  return response.data.data.project;
};

export const createProject = async (details) => {
  const response = await api.post("/projects", details);
  return response.data.data.project;
};

export const updateProject = async (projectId, details) => {
  const response = await api.patch(`/projects/${projectId}`, details);
  return response.data.data.project;
};

export const deleteProject = async (projectId) => {
  const response = await api.delete(`/projects/${projectId}`);
  return response.data.data.deleted;
};
