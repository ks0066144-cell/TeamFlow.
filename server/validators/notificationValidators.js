import { param, query } from "express-validator";

const notificationIdParam = param("notificationId")
  .isMongoId()
  .withMessage("Invalid notification id");

export const listNotificationsValidators = [
  query("unread")
    .optional()
    .isBoolean()
    .withMessage("Unread must be true or false"),
  query("page").optional().isInt({ min: 1 }).withMessage("Page must be 1 or more"),
  query("limit")
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage("Limit must be between 1 and 100"),
];

export const notificationIdValidators = [notificationIdParam];
