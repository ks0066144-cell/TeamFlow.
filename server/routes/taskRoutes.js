import { Router } from "express";

import {
  createComment,
  listComments,
} from "../controllers/commentController.js";
import {
  createTask,
  deleteTask,
  getTask,
  listTasks,
  updateTask,
} from "../controllers/taskController.js";
import requireAuth from "../middleware/auth.js";
import validate from "../middleware/validate.js";
import asyncHandler from "../utils/asyncHandler.js";
import {
  createCommentValidators,
  listCommentsValidators,
} from "../validators/commentValidators.js";
import {
  createTaskValidators,
  listTasksValidators,
  taskIdValidators,
  updateTaskValidators,
} from "../validators/taskValidators.js";

const router = Router();

router.use(requireAuth);

router.get("/", listTasksValidators, validate, asyncHandler(listTasks));
router.post("/", createTaskValidators, validate, asyncHandler(createTask));

router.get(
  "/:taskId/comments",
  listCommentsValidators,
  validate,
  asyncHandler(listComments),
);

router.post(
  "/:taskId/comments",
  createCommentValidators,
  validate,
  asyncHandler(createComment),
);

router.get("/:taskId", taskIdValidators, validate, asyncHandler(getTask));

router.patch(
  "/:taskId",
  updateTaskValidators,
  validate,
  asyncHandler(updateTask),
);

router.delete(
  "/:taskId",
  taskIdValidators,
  validate,
  asyncHandler(deleteTask),
);

export default router;
