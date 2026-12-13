import jwt from "jsonwebtoken";

import env from "../config/env.js";

const TOKEN_ISSUER = "teamflow-api";
const TOKEN_AUDIENCE = "teamflow-client";

export const signAuthToken = (user) =>
  jwt.sign(
    {
      sub: user._id.toString(),
      ver: user.tokenVersion ?? 0,
    },
    env.jwtSecret,
    {
      expiresIn: env.jwtExpiresIn,
      issuer: TOKEN_ISSUER,
      audience: TOKEN_AUDIENCE,
    },
  );

export const verifyAuthToken = (token) =>
  jwt.verify(token, env.jwtSecret, {
    issuer: TOKEN_ISSUER,
    audience: TOKEN_AUDIENCE,
  });

/**
 * Reads the expiry from the signed token so the cookie lifetime always
 * matches JWT_EXPIRES_IN without duplicating parsing logic.
 */
export const getTokenMaxAgeMs = (token) => {
  const decoded = jwt.decode(token);
  const fallback = 7 * 24 * 60 * 60 * 1000;

  if (!decoded || typeof decoded !== "object" || !decoded.exp) {
    return fallback;
  }

  return Math.max(0, decoded.exp * 1000 - Date.now());
};
