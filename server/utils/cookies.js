import env from "../config/env.js";
import { getTokenMaxAgeMs } from "./tokens.js";

const baseCookieOptions = () => ({
  httpOnly: true,
  secure: env.isProduction,
  sameSite: "lax",
  path: "/",
});

export const setAuthCookie = (res, token) => {
  res.cookie(env.cookieName, token, {
    ...baseCookieOptions(),
    maxAge: getTokenMaxAgeMs(token),
  });
};

export const clearAuthCookie = (res) => {
  res.clearCookie(env.cookieName, baseCookieOptions());
};
