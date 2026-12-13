import { body, param, query } from "express-validator";

import {
  TASK_PRIORITY_VALUES,
  TASK_STATUS_VALUES,
} from "../utils/constants.js";

const taskIdParam = param("taskId").isMongoId().withMessage("Invalid task id");

const taskTitleValidator = (optional = false) => {
  const validator = optional ? body("title").optional() : body("title");

  return validator
    .trim()
    .isLength({ min: 2, max: 140 })
    .withMessage("Task title must be between 2 and 140 characters");
};

const taskDescriptionValidator = body("description")
  .optional()
  .trim()
  .isLength({ max: 2000 })
  .withMessage("Description cannot exceed 2000 characters");

const taskStatusValidator = body("status")
  .optional()
  .isIn(TASK_STATUS_VALUES)
  .withMessage("Invalid task status");

const taskPriorityValidator = body("priority")
  .optional()
  .isIn(TASK_PRIORITY_VALUES)
  .withMessage("Invalid task priority");

const taskAssigneeValidator = body("assignee")
  .optional({ nullable: true })
  .isMongoId()
  .withMessage("Invalid assignee id");

const taskDueDateValidator = body("dueDate")
  .optional({ nullable: true })
  .isISO8601()
  .withMessage("Due date must be a valid date")
  .toDate();

export const createTaskValidators = [
  body("project").isMongoId().withMessage("Invalid project id"),
  taskTitleValidator(),
  taskDescriptionValidator,
  taskStatusValidator,
  taskPriorityValidator,
  taskAssigneeValidator,
  taskDueDateValidator,
];

export const updateTaskValidators = [
  taskIdParam,
  taskTitleValidator(true),
  taskDescriptionValidator,
  taskStatusValidator,
  taskPriorityValidator,
  taskAssigneeValidator,
  taskDueDateValidator,
];

export const listTasksValidators = [
  query("q")
    .optional()
    .trim()
    .isLength({ max: 140 })
    .withMessage("Search text cannot exceed 140 characters"),
  query("project").optional().isMongoId().withMessage("Invalid project id"),
  query("team").optional().isMongoId().withMessage("Invalid team id"),
  query("assignee").optional().isMongoId().withMessage("Invalid assignee id"),
  query("status")
    .optional()
    .isIn(TASK_STATUS_VALUES)
    .withMessage("Invalid task status"),
  query("priority")
    .optional()
    .isIn(TASK_PRIORITY_VALUES)
    .withMessage("Invalid task priority"),
  query("page")
    .optional()
    .isInt({ min: 1 })
    .withMessage("Page must be 1 or more"),
  query("limit")
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage("Limit must be between 1 and 100"),
];

export const taskIdValidators = [taskIdParam];
