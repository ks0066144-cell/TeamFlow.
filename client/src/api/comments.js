import api from "./client.js";

export const getComments = async (taskId, params = {}) => {
  const response = await api.get(`/tasks/${taskId}/comments`, { params });

  return {
    comments: response.data.data.comments,
    pagination: response.data.pagination,
  };
};

export const createComment = async (taskId, body) => {
  const response = await api.post(`/tasks/${taskId}/comments`, { body });
  return response.data.data.comment;
};

export const updateComment = async (commentId, body) => {
  const response = await api.patch(`/comments/${commentId}`, { body });
  return response.data.data.comment;
};

export const deleteComment = async (commentId) => {
  const response = await api.delete(`/comments/${commentId}`);
  return response.data.data.deleted;
};
