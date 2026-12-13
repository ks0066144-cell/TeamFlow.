import Activity from "../models/Activity.js";
import Comment from "../models/Comment.js";
import Notification from "../models/Notification.js";
import Project from "../models/Project.js";
import Task from "../models/Task.js";

/**
 * MongoDB Community running as a standalone server does not support
 * multi-document transactions. These helpers delete dependants before parents
 * so a failure never leaves a project/task pointing at missing children.
 * Callers should report a failed cleanup so the operation can be retried.
 */

export const deleteTaskCascade = async (taskId) => {
  const [comments, notifications, activities] = await Promise.all([
    Comment.deleteMany({ task: taskId }),
    Notification.deleteMany({ task: taskId }),
    Activity.deleteMany({ task: taskId }),
  ]);

  const task = await Task.findByIdAndDelete(taskId);

  return {
    task: task ? 1 : 0,
    comments: comments.deletedCount,
    notifications: notifications.deletedCount,
    activities: activities.deletedCount,
  };
};

export const deleteProjectCascade = async (projectId) => {
  const taskIds = await Task.find({ project: projectId }).distinct("_id");

  const [comments, notifications, activities] = await Promise.all([
    Comment.deleteMany({ task: { $in: taskIds } }),
    Notification.deleteMany({
      $or: [{ project: projectId }, { task: { $in: taskIds } }],
    }),
    Activity.deleteMany({
      $or: [{ project: projectId }, { task: { $in: taskIds } }],
    }),
  ]);

  const tasks = await Task.deleteMany({ project: projectId });
  const project = await Project.findByIdAndDelete(projectId);

  return {
    project: project ? 1 : 0,
    tasks: tasks.deletedCount,
    comments: comments.deletedCount,
    notifications: notifications.deletedCount,
    activities: activities.deletedCount,
  };
};

/**
 * Called when a user is removed from a team. Their assigned tasks in that team
 * become unassigned instead of remaining attached to someone without access.
 */
export const unassignTeamTasks = async (teamId, userId) => {
  const result = await Task.updateMany(
    { team: teamId, assignee: userId },
    { $set: { assignee: null } },
  );

  return result.modifiedCount;
};
