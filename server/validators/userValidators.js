import { body, query } from "express-validator";

import { strongPassword } from "./authValidators.js";

const notificationKeys = [
  "taskAssigned",
  "taskStatusChanged",
  "comments",
  "projectUpdates",
  "teamUpdates",
];

export const updateProfileValidators = [
  body("name")
    .optional()
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage("Name must be between 2 and 80 characters"),
  body("bio")
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage("Bio cannot exceed 500 characters"),
  body("avatarColor")
    .optional()
    .matches(/^#[0-9a-fA-F]{6}$/)
    .withMessage("Avatar color must be a hex color such as #6366f1"),
  body("notificationPreferences")
    .optional()
    .isObject()
    .withMessage("Notification preferences must be an object"),
  ...notificationKeys.map((key) =>
    body(`notificationPreferences.${key}`)
      .optional()
      .isBoolean()
      .withMessage(`${key} must be true or false`),
  ),
];

export const changePasswordValidators = [
  body("currentPassword")
    .isString()
    .withMessage("Current password must be text")
    .bail()
    .notEmpty()
    .withMessage("Current password is required"),
  strongPassword("newPassword", "New password"),
];

export const lookupUserValidators = [
  query("email")
    .trim()
    .toLowerCase()
    .isEmail()
    .withMessage("Please provide a valid email address"),
];
