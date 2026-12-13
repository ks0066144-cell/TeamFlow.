export const TEAM_ROLES = Object.freeze({
  OWNER: "owner",
  MANAGER: "manager",
  MEMBER: "member",
});

export const TEAM_ROLE_VALUES = Object.freeze(Object.values(TEAM_ROLES));

export const PROJECT_STATUSES = Object.freeze({
  PLANNING: "planning",
  ACTIVE: "active",
  ON_HOLD: "on_hold",
  COMPLETED: "completed",
});

export const PROJECT_STATUS_VALUES = Object.freeze(
  Object.values(PROJECT_STATUSES),
);

export const TASK_STATUSES = Object.freeze({
  TODO: "todo",
  IN_PROGRESS: "in_progress",
  IN_REVIEW: "in_review",
  COMPLETED: "completed",
});

export const TASK_STATUS_VALUES = Object.freeze(Object.values(TASK_STATUSES));

export const TASK_PRIORITIES = Object.freeze({
  LOW: "low",
  MEDIUM: "medium",
  HIGH: "high",
  URGENT: "urgent",
});

export const TASK_PRIORITY_VALUES = Object.freeze(
  Object.values(TASK_PRIORITIES),
);

/**
 * Numeric rank lets MongoDB sort by priority correctly. Sorting the text values
 * alphabetically would put "high" before "medium" and "urgent" last.
 */
export const PRIORITY_RANK = Object.freeze({
  low: 1,
  medium: 2,
  high: 3,
  urgent: 4,
});

export const NOTIFICATION_TYPES = Object.freeze([
  "task_assigned",
  "task_status_changed",
  "task_commented",
  "project_updated",
  "team_member_added",
  "team_member_removed",
  "team_role_changed",
  "team_ownership_transferred",
]);

export const ACTIVITY_ACTIONS = Object.freeze([
  "team_created",
  "team_updated",
  "team_member_added",
  "team_member_removed",
  "team_role_changed",
  "team_ownership_transferred",
  "project_created",
  "project_updated",
  "project_deleted",
  "task_created",
  "task_updated",
  "task_deleted",
  "task_assigned",
  "task_status_changed",
  "comment_added",
  "comment_edited",
  "comment_deleted",
]);
