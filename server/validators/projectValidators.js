import { body, param, query } from "express-validator";

import { PROJECT_STATUS_VALUES } from "../utils/constants.js";

const projectIdParam = param("projectId")
  .isMongoId()
  .withMessage("Invalid project id");

const projectNameValidator = (optional = false) => {
  const validator = optional ? body("name").optional() : body("name");

  return validator
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage("Project name must be between 2 and 100 characters");
};

const projectDescriptionValidator = body("description")
  .optional()
  .trim()
  .isLength({ max: 2000 })
  .withMessage("Description cannot exceed 2000 characters");

const projectStatusValidator = body("status")
  .optional()
  .isIn(PROJECT_STATUS_VALUES)
  .withMessage("Invalid project status");

const projectStartDateValidator = body("startDate")
  .optional()
  .isISO8601()
  .withMessage("Start date must be a valid date")
  .toDate();

const projectDeadlineValidator = (optional = false) => {
  const validator = optional ? body("deadline").optional() : body("deadline");

  return validator
    .isISO8601()
    .withMessage("Deadline must be a valid date")
    .toDate();
};

export const createProjectValidators = [
  body("team").isMongoId().withMessage("Invalid team id"),
  projectNameValidator(),
  projectDescriptionValidator,
  projectStatusValidator,
  projectStartDateValidator,
  projectDeadlineValidator(),
];

export const updateProjectValidators = [
  projectIdParam,
  projectNameValidator(true),
  projectDescriptionValidator,
  projectStatusValidator,
  projectStartDateValidator,
  projectDeadlineValidator(true),
];

export const listProjectsValidators = [
  query("q")
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage("Search text cannot exceed 100 characters"),
  query("team").optional().isMongoId().withMessage("Invalid team id"),
  query("status")
    .optional()
    .isIn(PROJECT_STATUS_VALUES)
    .withMessage("Invalid project status"),
  query("page").optional().isInt({ min: 1 }).withMessage("Page must be 1 or more"),
  query("limit")
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage("Limit must be between 1 and 100"),
];

export const projectIdValidators = [projectIdParam];
