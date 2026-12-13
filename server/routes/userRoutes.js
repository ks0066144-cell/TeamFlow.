import { Router } from "express";

import {
  changePassword,
  getProfile,
  lookupUser,
  updateProfile,
} from "../controllers/userController.js";
import requireAuth from "../middleware/auth.js";
import validate from "../middleware/validate.js";
import asyncHandler from "../utils/asyncHandler.js";
import {
  changePasswordValidators,
  lookupUserValidators,
  updateProfileValidators,
} from "../validators/userValidators.js";

const router = Router();

router.get("/me", requireAuth, asyncHandler(getProfile));

router.get(
  "/lookup",
  requireAuth,
  lookupUserValidators,
  validate,
  asyncHandler(lookupUser),
);

router.patch(
  "/me",
  requireAuth,
  updateProfileValidators,
  validate,
  asyncHandler(updateProfile),
);

router.patch(
  "/me/password",
  requireAuth,
  changePasswordValidators,
  validate,
  asyncHandler(changePassword),
);

export default router;
