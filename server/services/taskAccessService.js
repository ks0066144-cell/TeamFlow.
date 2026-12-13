import Project from "../models/Project.js";
import Task from "../models/Task.js";
import Team from "../models/Team.js";
import AppError from "../utils/AppError.js";
import { TEAM_ROLES } from "../utils/constants.js";
import { toIdString } from "../utils/schemaOptions.js";

/**
 * Loads a task only when the user belongs to its team and the task's project
 * still belongs to that same team. Missing and inaccessible tasks both return
 * 404 so private task ids are not revealed.
 */
export const getTaskForMember = async (taskId, userId) => {
  const task = await Task.findById(taskId);

  if (!task) {
    throw new AppError("Task not found", 404);
  }

  const [project, team] = await Promise.all([
    Project.findById(task.project),
    Team.findById(task.team),
  ]);
  const role = team?.getMemberRole(userId);

  if (
    !project ||
    !team ||
    !role ||
    toIdString(project.team) !== toIdString(team._id)
  ) {
    throw new AppError("Task not found", 404);
  }

  return { task, project, team, role };
};

/** Loads a task and enforces one of the allowed team roles. */
export const getTaskForRole = async (taskId, userId, allowedRoles) => {
  const access = await getTaskForMember(taskId, userId);

  if (!allowedRoles.includes(access.role)) {
    throw new AppError(
      "You do not have permission to perform this action",
      403,
    );
  }

  return access;
};

/**
 * Owners and managers can edit every task in their team. Members can edit
 * tasks they created or are currently assigned to.
 */
export const canModifyTask = (task, userId, role) => {
  if (!role) {
    return false;
  }

  if (role !== TEAM_ROLES.MEMBER) {
    return true;
  }

  const targetId = toIdString(userId);

  return (
    toIdString(task.createdBy) === targetId ||
    toIdString(task.assignee) === targetId
  );
};
