import { query } from "express-validator";

export const listActivitiesValidators = [
  query("team").optional().isMongoId().withMessage("Invalid team id"),
  query("project").optional().isMongoId().withMessage("Invalid project id"),
  query("task").optional().isMongoId().withMessage("Invalid task id"),
  query("page").optional().isInt({ min: 1 }).withMessage("Page must be 1 or more"),
  query("limit")
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage("Limit must be between 1 and 100"),
];
