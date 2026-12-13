import asyncHandler from "../utils/asyncHandler.js";
import AppError from "../utils/AppError.js";
import env from "../config/env.js";
import User from "../models/User.js";
import { verifyAuthToken } from "../utils/tokens.js";

const extractToken = (req) => {
  const cookieToken = req.cookies?.[env.cookieName];

  if (cookieToken) {
    return cookieToken;
  }

  const authorization = req.get("authorization");

  if (authorization?.startsWith("Bearer ")) {
    return authorization.slice(7).trim();
  }

  return null;
};

/**
 * Requires a valid signed JWT in the HTTP-only cookie (or a Bearer header for
 * API clients). The user is loaded from MongoDB so deleted accounts and
 * password changes invalidate sessions immediately.
 */
const requireAuth = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);

  if (!token) {
    throw new AppError("Authentication required. Please sign in.", 401);
  }

  let payload;

  try {
    payload = verifyAuthToken(token);
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      throw new AppError("Your session has expired. Please sign in again.", 401);
    }

    throw new AppError("Invalid authentication token. Please sign in again.", 401);
  }

  if (!payload?.sub) {
    throw new AppError("Invalid authentication token. Please sign in again.", 401);
  }

  const user = await User.findById(payload.sub).select("+tokenVersion");

  if (!user) {
    throw new AppError("This account no longer exists.", 401);
  }

  if ((payload.ver ?? 0) !== (user.tokenVersion ?? 0)) {
    throw new AppError(
      "Your session is no longer valid. Please sign in again.",
      401,
    );
  }

  req.user = user;
  req.tokenPayload = payload;

  next();
});

export default requireAuth;
