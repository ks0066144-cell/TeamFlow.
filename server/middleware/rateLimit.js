import { rateLimit } from "express-rate-limit";
import env from "../config/env.js";

const rateLimitResponse = (_req, res) => {
  res.status(429).json({
    success: false,
    message: "Too many requests. Please try again later.",
  });
};

const skip = () => env.isTest;

/** Broad protection for all API routes. */
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip,
  handler: rateLimitResponse,
});

/** Stricter limit for login and registration. */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skip,
  skipSuccessfulRequests: true,
  handler: rateLimitResponse,
});
