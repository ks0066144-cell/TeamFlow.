import { Router } from "express";

import {
  deleteComment,
  updateComment,
} from "../controllers/commentController.js";
import requireAuth from "../middleware/auth.js";
import validate from "../middleware/validate.js";
import asyncHandler from "../utils/asyncHandler.js";
import {
  commentIdValidators,
  updateCommentValidators,
} from "../validators/commentValidators.js";

const router = Router();

router.use(requireAuth);

router.patch(
  "/:commentId",
  updateCommentValidators,
  validate,
  asyncHandler(updateComment),
);

router.delete(
  "/:commentId",
  commentIdValidators,
  validate,
  asyncHandler(deleteComment),
);

export default router;
