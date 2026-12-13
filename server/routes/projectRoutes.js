import { Router } from "express";

import {
  createProject,
  deleteProject,
  getProject,
  listProjects,
  updateProject,
} from "../controllers/projectController.js";
import requireAuth from "../middleware/auth.js";
import validate from "../middleware/validate.js";
import asyncHandler from "../utils/asyncHandler.js";
import {
  createProjectValidators,
  listProjectsValidators,
  projectIdValidators,
  updateProjectValidators,
} from "../validators/projectValidators.js";

const router = Router();

router.use(requireAuth);

router.get("/", listProjectsValidators, validate, asyncHandler(listProjects));
router.post("/", createProjectValidators, validate, asyncHandler(createProject));

router.get(
  "/:projectId",
  projectIdValidators,
  validate,
  asyncHandler(getProject),
);

router.patch(
  "/:projectId",
  updateProjectValidators,
  validate,
  asyncHandler(updateProject),
);

router.delete(
  "/:projectId",
  projectIdValidators,
  validate,
  asyncHandler(deleteProject),
);

export default router;
