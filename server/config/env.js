import "dotenv/config";

/**
 * Validates environment variables once at startup and exposes a frozen
 * configuration object. Failing fast here prevents confusing runtime errors
 * later and makes sure secrets and database URLs are present.
 */
const errors = [];

const nodeEnv = process.env.NODE_ENV || "development";
if (!["development", "test", "production"].includes(nodeEnv)) {
  errors.push("NODE_ENV must be one of: development, test, production");
}

const port = Number(process.env.PORT ?? 5000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  errors.push("PORT must be an integer between 1 and 65535");
}

const mongodbUri = process.env.MONGODB_URI?.trim();
if (!mongodbUri) {
  errors.push("MONGODB_URI is required");
} else if (!/^mongodb(\+srv)?:\/\//.test(mongodbUri)) {
  errors.push("MONGODB_URI must start with mongodb:// or mongodb+srv://");
}

const mongodbTestUri = process.env.MONGODB_URI_TEST?.trim() || "";

const jwtSecret = process.env.JWT_SECRET?.trim();
if (!jwtSecret) {
  errors.push("JWT_SECRET is required");
} else if (jwtSecret.length < 32) {
  errors.push("JWT_SECRET must be at least 32 characters long");
} else if (jwtSecret.startsWith("replace_with")) {
  errors.push("JWT_SECRET must not use the placeholder value");
}

const jwtExpiresIn = process.env.JWT_EXPIRES_IN?.trim() || "7d";
if (!/^\d+[smhd]$/.test(jwtExpiresIn)) {
  errors.push("JWT_EXPIRES_IN must look like 7d, 12h, 30m, or 60s");
}

const rawClientUrls = process.env.CLIENT_URL || "http://localhost:5173";
const allowedOrigins = [
  ...new Set(
    rawClientUrls
      .split(",")
      .map((origin) => origin.trim().replace(/\/+$/, ""))
      .filter(Boolean),
  ),
];

if (allowedOrigins.length === 0) {
  errors.push("CLIENT_URL must contain at least one valid origin");
}

if (nodeEnv === "production" && !process.env.CLIENT_URL) {
  errors.push("CLIENT_URL is required in production");
}

if (errors.length > 0) {
  throw new Error(
    `Invalid environment configuration:\n- ${errors.join("\n- ")}`,
  );
}

const env = Object.freeze({
  nodeEnv,
  isProduction: nodeEnv === "production",
  isTest: nodeEnv === "test",
  port,
  mongodbUri,
  mongodbTestUri,
  jwtSecret,
  jwtExpiresIn,
  allowedOrigins,
  cookieName: "teamflow_token",
});

export default env;
