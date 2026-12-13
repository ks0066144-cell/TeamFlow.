import Notification from "../models/Notification.js";
import User from "../models/User.js";
import { toIdString } from "../utils/schemaOptions.js";

/**
 * Maps notification types to the matching user notification preference.
 * Keeping the mapping here means every caller honours preferences the same way.
 */
const PREFERENCE_BY_TYPE = Object.freeze({
  task_assigned: "taskAssigned",
  task_status_changed: "taskStatusChanged",
  task_commented: "comments",
  project_updated: "projectUpdates",
  team_member_added: "teamUpdates",
  team_member_removed: "teamUpdates",
  team_role_changed: "teamUpdates",
  team_ownership_transferred: "teamUpdates",
});

/**
 * Creates notifications for one or more real recipients. The actor is removed
 * from the recipient list so users are not notified about their own actions.
 * Recipients who disabled that notification category are skipped.
 */
export const notifyUsers = async ({
  recipients,
  actor = null,
  type,
  title,
  message,
  link,
  team = null,
  project = null,
  task = null,
}) => {
  const actorId = toIdString(actor);
  const recipientIds = [
    ...new Set(
      recipients.map((recipient) => toIdString(recipient)).filter(Boolean),
    ),
  ].filter((recipientId) => recipientId !== actorId);

  if (!recipientIds.length) {
    return [];
  }

  const users = await User.find({ _id: { $in: recipientIds } }).select(
    "notificationPreferences",
  );

  const preferenceKey = PREFERENCE_BY_TYPE[type];
  const allowedIds = users
    .filter(
      (user) =>
        !preferenceKey ||
        user.notificationPreferences?.[preferenceKey] !== false,
    )
    .map((user) => user._id);

  if (!allowedIds.length) {
    return [];
  }

  return Notification.insertMany(
    allowedIds.map((recipient) => ({
      recipient,
      actor,
      type,
      title,
      message,
      ...(link ? { link } : {}),
      team,
      project,
      task,
    })),
  );
};

export const notifyUser = (options) =>
  notifyUsers({ ...options, recipients: [options.recipient] });
