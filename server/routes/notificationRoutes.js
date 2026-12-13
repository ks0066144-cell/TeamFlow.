import { Router } from "express";

import {
  deleteNotification,
  getUnreadCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../controllers/notificationController.js";
import requireAuth from "../middleware/auth.js";
import validate from "../middleware/validate.js";
import asyncHandler from "../utils/asyncHandler.js";
import {
  listNotificationsValidators,
  notificationIdValidators,
} from "../validators/notificationValidators.js";

const router = Router();

router.use(requireAuth);

router.get(
  "/",
  listNotificationsValidators,
  validate,
  asyncHandler(listNotifications),
);

router.get("/unread-count", asyncHandler(getUnreadCount));

router.patch("/read-all", asyncHandler(markAllNotificationsRead));

router.patch(
  "/:notificationId/read",
  notificationIdValidators,
  validate,
  asyncHandler(markNotificationRead),
);

router.delete(
  "/:notificationId",
  notificationIdValidators,
  validate,
  asyncHandler(deleteNotification),
);

export default router;
