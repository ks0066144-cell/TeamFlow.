import Project from "../models/Project.js";
import Team from "../models/Team.js";
import { recordActivity } from "../services/activityService.js";
import { deleteProjectCascade } from "../services/cascadeService.js";
import { notifyUsers } from "../services/notificationService.js";
import {
  getProjectForMember,
  getProjectForRole,
} from "../services/projectAccessService.js";
import {
  getTeamForMember,
  getTeamForRole,
  TEAM_MANAGER_ROLES,
} from "../services/teamAccessService.js";
import { getTaskStatsByProjectIds } from "../services/taskStatsService.js";
import escapeRegex from "../utils/escapeRegex.js";
import { buildPagination, getPagination } from "../utils/pagination.js";

const PROJECT_POPULATE = [
  { path: "team", select: "name" },
  { path: "createdBy", select: "name email avatarColor" },
];

const populateProject = (project) => project.populate(PROJECT_POPULATE);

const serializeProject = (project, currentUserRole, taskStats = {}) => ({
  ...project.toJSON(),
  currentUserRole,
  taskCount: taskStats.taskCount ?? 0,
  completedTaskCount: taskStats.completedTaskCount ?? 0,
});

export const listProjects = async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const search = req.query.q?.trim();

  let teams;

  if (req.query.team) {
    const team = await getTeamForMember(req.query.team, req.user._id);
    teams = [team];
  } else {
    teams = await Team.find({ "members.user": req.user._id }).select("members");
  }

  const teamIds = teams.map((team) => team._id);
  const roleByTeam = new Map(
    teams.map((team) => [
      team._id.toString(),
      team.getMemberRole(req.user._id),
    ]),
  );

  const filter = { team: { $in: teamIds } };

  if (search) {
    const pattern = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ name: pattern }, { description: pattern }];
  }

  if (req.query.status) {
    filter.status = req.query.status;
  }

  const [projects, total] = await Promise.all([
    Project.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate(PROJECT_POPULATE),
    Project.countDocuments(filter),
  ]);

  const taskStats = await getTaskStatsByProjectIds(
    projects.map((project) => project._id),
  );

  res.status(200).json({
    success: true,
    data: {
      projects: projects.map((project) =>
        serializeProject(
          project,
          roleByTeam.get(project.team._id.toString()),
          taskStats.get(project.id),
        ),
      ),
    },
    pagination: buildPagination(page, limit, total),
  });
};

export const getProject = async (req, res) => {
  const { project, role } = await getProjectForMember(
    req.params.projectId,
    req.user._id,
  );

  await populateProject(project);

  const taskStats = await getTaskStatsByProjectIds([project._id]);

  res.status(200).json({
    success: true,
    data: {
      project: serializeProject(project, role, taskStats.get(project.id)),
    },
  });
};

export const createProject = async (req, res) => {
  const team = await getTeamForRole(
    req.body.team,
    req.user._id,
    TEAM_MANAGER_ROLES,
  );

  const project = await Project.create({
    name: req.body.name,
    description: req.body.description,
    status: req.body.status,
    startDate: req.body.startDate,
    deadline: req.body.deadline,
    team: team._id,
    createdBy: req.user._id,
  });

  await recordActivity({
    team: team._id,
    project: project._id,
    actor: req.user._id,
    action: "project_created",
    message: `${req.user.name} created project "${project.name}"`,
  });

  await populateProject(project);

  res.status(201).json({
    success: true,
    message: "Project created successfully",
    data: {
      project: serializeProject(
        project,
        team.getMemberRole(req.user._id),
      ),
    },
  });
};

export const updateProject = async (req, res) => {
  const { project, team, role } = await getProjectForRole(
    req.params.projectId,
    req.user._id,
    TEAM_MANAGER_ROLES,
  );

  const editableFields = [
    "name",
    "description",
    "status",
    "startDate",
    "deadline",
  ];

  for (const field of editableFields) {
    if (req.body[field] !== undefined) {
      project[field] = req.body[field];
    }
  }

  await project.save();

  await recordActivity({
    team: team._id,
    project: project._id,
    actor: req.user._id,
    action: "project_updated",
    message: `${req.user.name} updated project "${project.name}"`,
  });

  await notifyUsers({
    recipients: team.members.map((member) => member.user),
    actor: req.user._id,
    type: "project_updated",
    title: "Project updated",
    message: `${req.user.name} updated "${project.name}"`,
    link: `/projects/${project._id}`,
    team: team._id,
    project: project._id,
  });

  await populateProject(project);

  const taskStats = await getTaskStatsByProjectIds([project._id]);

  res.status(200).json({
    success: true,
    message: "Project updated successfully",
    data: {
      project: serializeProject(project, role, taskStats.get(project.id)),
    },
  });
};

export const deleteProject = async (req, res) => {
  const { project, team } = await getProjectForRole(
    req.params.projectId,
    req.user._id,
    TEAM_MANAGER_ROLES,
  );

  const deleted = await deleteProjectCascade(project._id);

  await recordActivity({
    team: team._id,
    project: null,
    actor: req.user._id,
    action: "project_deleted",
    message: `${req.user.name} deleted project "${project.name}"`,
    metadata: { projectId: project._id.toString(), name: project.name },
  });

  res.status(200).json({
    success: true,
    message: "Project deleted successfully",
    data: { deleted },
  });
};
