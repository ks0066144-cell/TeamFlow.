import http from "node:http";

import app from "./app.js";
import env from "./config/env.js";
import connectDB, { disconnectDB } from "./config/db.js";

let server;
let isShuttingDown = false;

const shutdown = async (signal) => {
  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;
  console.log(`${signal} received. Shutting down gracefully...`);

  const forceExitTimer = setTimeout(() => {
    console.error("Graceful shutdown timed out. Forcing exit.");
    process.exit(1);
  }, 10_000);
  forceExitTimer.unref();

  try {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }

    await disconnectDB();
    clearTimeout(forceExitTimer);
    console.log("Shutdown complete.");
    process.exit(0);
  } catch (error) {
    console.error("Error during shutdown:", error);
    process.exit(1);
  }
};

const startServer = async () => {
  await connectDB();

  server = http.createServer(app);

  server.listen(env.port, () => {
    console.log(
      `TeamFlow server running on port ${env.port} (${env.nodeEnv})`,
    );
  });
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

process.on("unhandledRejection", (reason) => {
  console.error("Unhandled promise rejection:", reason);
  shutdown("unhandledRejection");
});

process.on("uncaughtException", (error) => {
  console.error("Uncaught exception:", error);
  shutdown("uncaughtException");
});

startServer().catch((error) => {
  console.error("Server startup failed:", error.message);
  process.exit(1);
});
