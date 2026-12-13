import Team from "../models/Team.js";
import AppError from "../utils/AppError.js";
import { TEAM_ROLES } from "../utils/constants.js";

export const TEAM_MANAGER_ROLES = Object.freeze([
  TEAM_ROLES.OWNER,
  TEAM_ROLES.MANAGER,
]);

export const OWNER_ONLY = Object.freeze([TEAM_ROLES.OWNER]);

/**
 * Loads a team only when the user is a member. Non-members receive 404 for
 * both missing and inaccessible teams so the API does not reveal which team
 * ids exist.
 */
export const getTeamForMember = async (teamId, userId) => {
  const team = await Team.findById(teamId);

  if (!team || !team.getMemberRole(userId)) {
    throw new AppError("Team not found", 404);
  }

  return team;
};

/** Loads a team and enforces one of the allowed team roles. */
export const getTeamForRole = async (teamId, userId, allowedRoles) => {
  const team = await getTeamForMember(teamId, userId);
  const role = team.getMemberRole(userId);

  if (!allowedRoles.includes(role)) {
    throw new AppError(
      "You do not have permission to perform this action",
      403,
    );
  }

  return team;
};
