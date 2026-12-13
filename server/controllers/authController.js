import bcrypt from "bcryptjs";

import User from "../models/User.js";
import AppError from "../utils/AppError.js";
import { clearAuthCookie, setAuthCookie } from "../utils/cookies.js";
import { signAuthToken } from "../utils/tokens.js";

const normalizeEmail = (email) => email.trim().toLowerCase();

/**
 * A dummy bcrypt comparison makes unknown-email logins take a similar amount
 * of time as wrong-password logins, reducing account enumeration through
 * response timing.
 */
let dummyPasswordHashPromise;
const getDummyPasswordHash = () => {
  dummyPasswordHashPromise ??= User.hashPassword(
    "teamflow-timing-protection-only",
  );
  return dummyPasswordHashPromise;
};

export const register = async (req, res) => {
  const { name, password } = req.body;
  const email = normalizeEmail(req.body.email);

  const existingUser = await User.exists({ email });

  if (existingUser) {
    throw new AppError("An account with this email already exists", 409);
  }

  const passwordHash = await User.hashPassword(password);
  const user = await User.create({ name, email, passwordHash });

  const token = signAuthToken(user);
  setAuthCookie(res, token);

  res.status(201).json({
    success: true,
    message: "Account created successfully",
    data: { user },
  });
};

export const login = async (req, res) => {
  const email = normalizeEmail(req.body.email);
  const { password } = req.body;

  const user = await User.findOne({ email }).select(
    "+passwordHash +tokenVersion",
  );

  if (!user) {
    await bcrypt.compare(password, await getDummyPasswordHash());
    throw new AppError("Invalid email or password", 401);
  }

  const passwordMatches = await user.verifyPassword(password);

  if (!passwordMatches) {
    throw new AppError("Invalid email or password", 401);
  }

  user.lastLoginAt = new Date();
  await user.save();

  const token = signAuthToken(user);
  setAuthCookie(res, token);

  res.status(200).json({
    success: true,
    message: "Logged in successfully",
    data: { user },
  });
};

export const logout = async (_req, res) => {
  clearAuthCookie(res);

  res.status(200).json({
    success: true,
    message: "Logged out successfully",
  });
};

export const getMe = async (req, res) => {
  res.status(200).json({
    success: true,
    data: { user: req.user },
  });
};
