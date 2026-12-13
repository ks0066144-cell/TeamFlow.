import "dotenv/config";
import { defineConfig } from "vitest/config";

const testDatabaseUri =
  process.env.MONGODB_URI_TEST ||
  "mongodb://127.0.0.1:27017/teamflow_test";

export default defineConfig({
  test: {
    environment: "node",
    globals: false,
    fileParallelism: false,
    setupFiles: ["./tests/setup.js"],
    env: {
      NODE_ENV: "test",
      MONGODB_URI: testDatabaseUri,
    },
    testTimeout: 15_000,
    hookTimeout: 30_000,
  },
});
