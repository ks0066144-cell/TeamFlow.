import mongoose from "mongoose";
import env from "./env.js";

/**
 * Connects to MongoDB using the validated URI. Connection lifecycle is owned
 * by server.js so startup and graceful shutdown stay in one place.
 */
const connectDB = async () => {
  mongoose.set("strictQuery", true);

  const connection = await mongoose.connect(env.mongodbUri, {
    serverSelectionTimeoutMS: 10_000,
  });

  console.log(
    `MongoDB connected: ${connection.connection.host}/${connection.connection.name}`,
  );

  return connection;
};

/**
 * Closes the Mongoose connection. Safe to call when already disconnected.
 */
export const disconnectDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
};

export default connectDB;
