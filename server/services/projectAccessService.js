import Project from "../models/Project.js";
import Team from "../models/Team.js";
import AppError from "../utils/AppError.js";

/**
 * Loads a project only when the user belongs to its team. Missing projects and
 * projects on teams the user cannot access both return 404 so the API does not
 * reveal private project ids.
 */
export const getProjectForMember = async (projectId, userId) => {
  const project = await Project.findById(projectId);

  if (!project) {
    throw new AppError("Project not found", 404);
  }

  const team = await Team.findById(project.team);
  const role = team?.getMemberRole(userId);

  if (!team || !role) {
    throw new AppError("Project not found", 404);
  }

  return { project, team, role };
};

/** Loads a project and enforces one of the allowed team roles. */
export const getProjectForRole = async (
  projectId,
  userId,
  allowedRoles,
) => {
  const access = await getProjectForMember(projectId, userId);

  if (!allowedRoles.includes(access.role)) {
    throw new AppError(
      "You do not have permission to perform this action",
      403,
    );
  }

  return access;
};
