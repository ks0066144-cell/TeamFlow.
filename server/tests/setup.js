import { afterAll, beforeAll, beforeEach } from "vitest";
import mongoose from "mongoose";

import env from "../config/env.js";
import * as models from "../models/index.js";

const TEST_DATABASE_URI =
  env.mongodbTestUri ||
  process.env.MONGODB_URI_TEST ||
  "mongodb://127.0.0.1:27017/teamflow_test";

const assertTestDatabase = () => {
  const name = mongoose.connection.name;

  if (!name || !name.endsWith("_test")) {
    throw new Error(
      `Refusing to run tests against database "${name}". The database name must end with "_test".`,
    );
  }
};

beforeAll(async () => {
  // Connect explicitly to the test URI so a misconfigured .env can never
  // point the suite at the development database.
  await mongoose.connect(TEST_DATABASE_URI, {
    serverSelectionTimeoutMS: 10_000,
  });
  assertTestDatabase();

  await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(models).map((model) => model.init()));
});

beforeEach(async () => {
  assertTestDatabase();

  const collections = await mongoose.connection.db.collections();
  await Promise.all(
    collections
      .filter((collection) => !collection.collectionName.startsWith("system."))
      .map((collection) => collection.deleteMany({})),
  );
});

afterAll(async () => {
  if (mongoose.connection.readyState !== 0) {
    assertTestDatabase();
    await mongoose.connection.dropDatabase();
    await mongoose.connection.close();
  }
});
