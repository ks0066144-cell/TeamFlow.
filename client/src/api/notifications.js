import api from "./client.js";

export const NOTIFICATIONS_CHANGED_EVENT = "teamflow:notifications-changed";

/** Lets pages tell the app shell to refresh its unread-count badge. */
export const emitNotificationsChanged = (unreadCount) => {
  window.dispatchEvent(
    new CustomEvent(NOTIFICATIONS_CHANGED_EVENT, { detail: { unreadCount } }),
  );
};

export const getNotifications = async (params = {}) => {
  const response = await api.get("/notifications", { params });

  return {
    notifications: response.data.data.notifications,
    unreadCount: response.data.data.unreadCount,
    pagination: response.data.pagination,
  };
};

export const getUnreadCount = async () => {
  const response = await api.get("/notifications/unread-count");
  return response.data.data.unreadCount;
};

export const markNotificationRead = async (notificationId) => {
  const response = await api.patch(`/notifications/${notificationId}/read`);
  return response.data.data.notification;
};

export const markAllNotificationsRead = async () => {
  const response = await api.patch("/notifications/read-all");
  return response.data.data.updated;
};

export const deleteNotification = async (notificationId) => {
  const response = await api.delete(`/notifications/${notificationId}`);
  return response.data.data.deleted;
};
