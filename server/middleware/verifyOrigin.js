import env from "../config/env.js";
import AppError from "../utils/AppError.js";

const unsafeMethods = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * Secondary CSRF defense for cookie-based authentication.
 * Cross-site form posts include an Origin header; requests from scripts or
 * tools (such as Supertest) may omit it and are allowed. CORS alone does not
 * prevent CSRF, so mutating browser requests must come from an allowed origin.
 */
const verifyOrigin = (req, _res, next) => {
  if (!unsafeMethods.has(req.method)) {
    return next();
  }

  const origin = req.get("origin");

  if (!origin) {
    return next();
  }

  const normalizedOrigin = origin.replace(/\/+$/, "");

  if (!env.allowedOrigins.includes(normalizedOrigin)) {
    return next(new AppError("Request origin is not allowed", 403));
  }

  return next();
};

export default verifyOrigin;
