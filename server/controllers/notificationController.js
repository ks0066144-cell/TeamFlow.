import Notification from "../models/Notification.js";
import AppError from "../utils/AppError.js";
import { buildPagination, getPagination } from "../utils/pagination.js";

const NOTIFICATION_POPULATE = [
  { path: "actor", select: "name email avatarColor" },
  { path: "team", select: "name" },
  { path: "project", select: "name" },
  { path: "task", select: "title status" },
];

export const listNotifications = async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter = { recipient: req.user._id };

  if (req.query.unread === "true") {
    filter.readAt = null;
  }

  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate(NOTIFICATION_POPULATE),
    Notification.countDocuments(filter),
    Notification.countDocuments({
      recipient: req.user._id,
      readAt: null,
    }),
  ]);

  res.status(200).json({
    success: true,
    data: { notifications, unreadCount },
    pagination: buildPagination(page, limit, total),
  });
};

export const getUnreadCount = async (req, res) => {
  const count = await Notification.countDocuments({
    recipient: req.user._id,
    readAt: null,
  });

  res.status(200).json({
    success: true,
    data: { unreadCount: count },
  });
};

export const markNotificationRead = async (req, res) => {
  const notification = await Notification.findOne({
    _id: req.params.notificationId,
    recipient: req.user._id,
  });

  if (!notification) {
    throw new AppError("Notification not found", 404);
  }

  if (!notification.readAt) {
    notification.readAt = new Date();
    await notification.save();
  }

  await notification.populate(NOTIFICATION_POPULATE);

  res.status(200).json({
    success: true,
    message: "Notification marked as read",
    data: { notification },
  });
};

export const markAllNotificationsRead = async (req, res) => {
  const result = await Notification.updateMany(
    { recipient: req.user._id, readAt: null },
    { $set: { readAt: new Date() } },
  );

  res.status(200).json({
    success: true,
    message: "All notifications marked as read",
    data: { updated: result.modifiedCount },
  });
};

export const deleteNotification = async (req, res) => {
  const notification = await Notification.findOneAndDelete({
    _id: req.params.notificationId,
    recipient: req.user._id,
  });

  if (!notification) {
    throw new AppError("Notification not found", 404);
  }

  res.status(200).json({
    success: true,
    message: "Notification deleted successfully",
    data: { deleted: { notification: 1 } },
  });
};
