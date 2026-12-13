import { Router } from "express";

import {
  getMe,
  login,
  logout,
  register,
} from "../controllers/authController.js";
import requireAuth from "../middleware/auth.js";
import { authLimiter } from "../middleware/rateLimit.js";
import validate from "../middleware/validate.js";
import asyncHandler from "../utils/asyncHandler.js";
import {
  loginValidators,
  registerValidators,
} from "../validators/authValidators.js";

const router = Router();

router.post(
  "/register",
  authLimiter,
  registerValidators,
  validate,
  asyncHandler(register),
);

router.post(
  "/login",
  authLimiter,
  loginValidators,
  validate,
  asyncHandler(login),
);

router.post("/logout", asyncHandler(logout));

router.get("/me", requireAuth, asyncHandler(getMe));

export default router;
