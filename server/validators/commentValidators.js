import { body, param, query } from "express-validator";

const taskIdParam = param("taskId").isMongoId().withMessage("Invalid task id");

const commentIdParam = param("commentId")
  .isMongoId()
  .withMessage("Invalid comment id");

const commentBodyValidator = body("body")
  .trim()
  .isLength({ min: 1, max: 2000 })
  .withMessage("Comment must be between 1 and 2000 characters");

export const createCommentValidators = [taskIdParam, commentBodyValidator];

export const listCommentsValidators = [
  taskIdParam,
  query("page").optional().isInt({ min: 1 }).withMessage("Page must be 1 or more"),
  query("limit")
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage("Limit must be between 1 and 100"),
];

export const updateCommentValidators = [commentIdParam, commentBodyValidator];

export const commentIdValidators = [commentIdParam];
