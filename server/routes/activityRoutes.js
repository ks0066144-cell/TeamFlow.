import { Router } from "express";

import { listActivities } from "../controllers/activityController.js";
import requireAuth from "../middleware/auth.js";
import validate from "../middleware/validate.js";
import asyncHandler from "../utils/asyncHandler.js";
import { listActivitiesValidators } from "../validators/activityValidators.js";

const router = Router();

router.use(requireAuth);

router.get(
  "/",
  listActivitiesValidators,
  validate,
  asyncHandler(listActivities),
);

export default router;
