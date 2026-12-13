import Project from "../models/Project.js";
import Team from "../models/Team.js";
import User from "../models/User.js";
import { recordActivity } from "../services/activityService.js";
import { notifyUser } from "../services/notificationService.js";
import AppError from "../utils/AppError.js";
import { TEAM_ROLES } from "../utils/constants.js";
import { buildPagination, getPagination } from "../utils/pagination.js";
import escapeRegex from "../utils/escapeRegex.js";
import {
  getTeamForMember,
  getTeamForRole,
  OWNER_ONLY,
  TEAM_MANAGER_ROLES,
} from "../services/teamAccessService.js";
import { unassignTeamTasks } from "../services/cascadeService.js";

const OWNER_POPULATE = {
  path: "owner",
  select: "name email avatarColor",
};

const MEMBERS_POPULATE = {
  path: "members.user",
  select: "name email avatarColor",
};

const populateTeam = (team) =>
  team.populate([OWNER_POPULATE, MEMBERS_POPULATE]);

const serializeTeam = (team, currentUserId, extra = {}) => ({
  ...team.toJSON(),
  currentUserRole: team.getMemberRole(currentUserId),
  memberCount: team.members.length,
  ...extra,
});

export const listTeams = async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const search = req.query.q?.trim();

  const filter = { "members.user": req.user._id };

  if (search) {
    const pattern = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ name: pattern }, { description: pattern }];
  }

  const [teams, total] = await Promise.all([
    Team.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate(OWNER_POPULATE)
      .populate(MEMBERS_POPULATE),
    Team.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: {
      teams: teams.map((team) => serializeTeam(team, req.user._id)),
    },
    pagination: buildPagination(page, limit, total),
  });
};

export const getTeam = async (req, res) => {
  const team = await getTeamForMember(req.params.teamId, req.user._id);
  await populateTeam(team);

  const projectCount = await Project.countDocuments({ team: team._id });

  res.status(200).json({
    success: true,
    data: {
      team: serializeTeam(team, req.user._id, { projectCount }),
    },
  });
};

export const createTeam = async (req, res) => {
  const { name, description } = req.body;

  const team = await Team.create({
    name,
    description,
    owner: req.user._id,
  });

  await recordActivity({
    team: team._id,
    actor: req.user._id,
    action: "team_created",
    message: `${req.user.name} created team "${team.name}"`,
  });

  await populateTeam(team);

  res.status(201).json({
    success: true,
    message: "Team created successfully",
    data: {
      team: serializeTeam(team, req.user._id, { projectCount: 0 }),
    },
  });
};

export const updateTeam = async (req, res) => {
  const team = await getTeamForRole(
    req.params.teamId,
    req.user._id,
    TEAM_MANAGER_ROLES,
  );

  if (req.body.name !== undefined) {
    team.name = req.body.name;
  }

  if (req.body.description !== undefined) {
    team.description = req.body.description;
  }

  await team.save();

  await recordActivity({
    team: team._id,
    actor: req.user._id,
    action: "team_updated",
    message: `${req.user.name} updated team "${team.name}"`,
  });

  await populateTeam(team);

  res.status(200).json({
    success: true,
    message: "Team updated successfully",
    data: {
      team: serializeTeam(team, req.user._id),
    },
  });
};

export const addMember = async (req, res) => {
  const team = await getTeamForRole(
    req.params.teamId,
    req.user._id,
    TEAM_MANAGER_ROLES,
  );

  const email = req.body.email.trim().toLowerCase();
  const requestedRole = req.body.role ?? TEAM_ROLES.MEMBER;
  const actorRole = team.getMemberRole(req.user._id);

  if (
    actorRole === TEAM_ROLES.MANAGER &&
    requestedRole !== TEAM_ROLES.MEMBER
  ) {
    throw new AppError("Managers can only add members with the member role", 403);
  }

  const user = await User.findOne({ email }).select("name email avatarColor");

  if (!user) {
    throw new AppError("No registered user found with that email", 404);
  }

  if (team.getMemberRole(user._id)) {
    throw new AppError("This user is already a team member", 409);
  }

  team.members.push({ user: user._id, role: requestedRole });
  await team.save();

  await recordActivity({
    team: team._id,
    actor: req.user._id,
    action: "team_member_added",
    message: `${req.user.name} added ${user.name} to the team`,
    metadata: { userId: user._id.toString(), role: requestedRole },
  });

  await notifyUser({
    recipient: user._id,
    actor: req.user._id,
    type: "team_member_added",
    title: "Added to a team",
    message: `${req.user.name} added you to "${team.name}"`,
    link: `/teams/${team._id}`,
    team: team._id,
  });

  await populateTeam(team);

  res.status(200).json({
    success: true,
    message: "Team member added successfully",
    data: {
      team: serializeTeam(team, req.user._id),
    },
  });
};

export const updateMemberRole = async (req, res) => {
  const team = await getTeamForRole(
    req.params.teamId,
    req.user._id,
    OWNER_ONLY,
  );

  const targetId = req.params.userId;
  const target = team.members.find(
    (member) => member.user?.toString() === targetId,
  );

  if (!target) {
    throw new AppError("Team member not found", 404);
  }

  if (target.role === TEAM_ROLES.OWNER) {
    throw new AppError(
      "The team owner's role cannot be changed. Transfer ownership instead.",
      400,
    );
  }

  const previousRole = target.role;
  target.role = req.body.role;
  await team.save();

  await recordActivity({
    team: team._id,
    actor: req.user._id,
    action: "team_role_changed",
    message: `${req.user.name} changed a team member's role to ${target.role}`,
    metadata: {
      userId: target.user.toString(),
      previousRole,
      role: target.role,
    },
  });

  await notifyUser({
    recipient: target.user,
    actor: req.user._id,
    type: "team_role_changed",
    title: "Team role updated",
    message: `${req.user.name} changed your role to ${target.role} in "${team.name}"`,
    link: `/teams/${team._id}`,
    team: team._id,
  });

  await populateTeam(team);

  res.status(200).json({
    success: true,
    message: "Team member role updated successfully",
    data: {
      team: serializeTeam(team, req.user._id),
    },
  });
};

export const removeMember = async (req, res) => {
  const team = await getTeamForRole(
    req.params.teamId,
    req.user._id,
    TEAM_MANAGER_ROLES,
  );

  const targetId = req.params.userId;
  const actorRole = team.getMemberRole(req.user._id);
  const target = team.members.find(
    (member) => member.user?.toString() === targetId,
  );

  if (!target) {
    throw new AppError("Team member not found", 404);
  }

  if (target.role === TEAM_ROLES.OWNER) {
    throw new AppError(
      "The team owner cannot be removed. Transfer ownership first.",
      403,
    );
  }

  if (
    actorRole === TEAM_ROLES.MANAGER &&
    target.role !== TEAM_ROLES.MEMBER
  ) {
    throw new AppError("Managers can only remove members", 403);
  }

  if (req.user._id.toString() === targetId) {
    throw new AppError("You cannot remove yourself from the team", 403);
  }

  // Unassign first so a failure cannot leave tasks pointing at someone who no
  // longer belongs to the team.
  await unassignTeamTasks(team._id, targetId);

  team.members = team.members.filter(
    (member) => member.user?.toString() !== targetId,
  );

  await team.save();

  await recordActivity({
    team: team._id,
    actor: req.user._id,
    action: "team_member_removed",
    message: `${req.user.name} removed a member from the team`,
    metadata: { userId: targetId, role: target.role },
  });

  await notifyUser({
    recipient: target.user,
    actor: req.user._id,
    type: "team_member_removed",
    title: "Removed from a team",
    message: `${req.user.name} removed you from "${team.name}"`,
    link: "/notifications",
    team: team._id,
  });

  await populateTeam(team);

  res.status(200).json({
    success: true,
    message: "Team member removed successfully",
    data: {
      team: serializeTeam(team, req.user._id),
    },
  });
};

export const transferOwnership = async (req, res) => {
  const team = await getTeamForRole(
    req.params.teamId,
    req.user._id,
    OWNER_ONLY,
  );

  const targetId = req.body.userId;

  if (targetId === req.user._id.toString()) {
    throw new AppError("You already own this team", 400);
  }

  const target = team.members.find(
    (member) => member.user?.toString() === targetId,
  );

  if (!target) {
    throw new AppError("Team member not found", 404);
  }

  const previousOwner = team.owner;
  team.owner = target.user;
  await team.save();

  await recordActivity({
    team: team._id,
    actor: req.user._id,
    action: "team_ownership_transferred",
    message: `${req.user.name} transferred team ownership`,
    metadata: {
      previousOwner: previousOwner.toString(),
      owner: target.user.toString(),
    },
  });

  await notifyUser({
    recipient: target.user,
    actor: req.user._id,
    type: "team_ownership_transferred",
    title: "You are now a team owner",
    message: `${req.user.name} transferred ownership of "${team.name}" to you`,
    link: `/teams/${team._id}`,
    team: team._id,
  });

  await populateTeam(team);

  res.status(200).json({
    success: true,
    message: "Team ownership transferred successfully",
    data: {
      team: serializeTeam(team, req.user._id),
    },
  });
};
