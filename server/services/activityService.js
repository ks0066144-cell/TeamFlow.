import Activity from "../models/Activity.js";

/**
 * Creates one activity record. Activities are real audit entries written after
 * the primary mutation succeeds, not seeded or generated demo data.
 */
export const recordActivity = async ({
  team,
  actor,
  action,
  project = null,
  task = null,
  message,
  metadata = {},
}) =>
  Activity.create({
    team,
    actor,
    action,
    project,
    task,
    message,
    metadata,
  });
