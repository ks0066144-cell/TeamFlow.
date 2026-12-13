import api from "./client.js";

export const getTeams = async (params = {}) => {
  const response = await api.get("/teams", { params });

  return {
    teams: response.data.data.teams,
    pagination: response.data.pagination,
  };
};

export const getTeam = async (teamId) => {
  const response = await api.get(`/teams/${teamId}`);
  return response.data.data.team;
};

export const createTeam = async (details) => {
  const response = await api.post("/teams", details);
  return response.data.data.team;
};

export const updateTeam = async (teamId, details) => {
  const response = await api.patch(`/teams/${teamId}`, details);
  return response.data.data.team;
};

export const addTeamMember = async (teamId, details) => {
  const response = await api.post(`/teams/${teamId}/members`, details);
  return response.data.data.team;
};

export const updateTeamMemberRole = async (teamId, userId, role) => {
  const response = await api.patch(`/teams/${teamId}/members/${userId}`, {
    role,
  });
  return response.data.data.team;
};

export const removeTeamMember = async (teamId, userId) => {
  const response = await api.delete(`/teams/${teamId}/members/${userId}`);
  return response.data.data.team;
};

export const transferTeamOwnership = async (teamId, userId) => {
  const response = await api.patch(`/teams/${teamId}/owner`, { userId });
  return response.data.data.team;
};
