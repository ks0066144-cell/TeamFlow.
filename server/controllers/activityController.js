import Activity from "../models/Activity.js";
import Team from "../models/Team.js";
import { getProjectForMember } from "../services/projectAccessService.js";
import { getTaskForMember } from "../services/taskAccessService.js";
import { getTeamForMember } from "../services/teamAccessService.js";
import AppError from "../utils/AppError.js";
import { toIdString } from "../utils/schemaOptions.js";
import { buildPagination, getPagination } from "../utils/pagination.js";

const ACTIVITY_POPULATE = [
  { path: "actor", select: "name email avatarColor" },
  { path: "team", select: "name" },
  { path: "project", select: "name" },
  { path: "task", select: "title status" },
];

export const listActivities = async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  let team;
  let projectFilter;
  let taskFilter;

  if (req.query.team) {
    team = await getTeamForMember(req.query.team, req.user._id);
  }

  if (req.query.project) {
    const access = await getProjectForMember(
      req.query.project,
      req.user._id,
    );

    if (team && team.id !== access.team.id) {
      throw new AppError("Project not found", 404);
    }

    team = access.team;
    projectFilter = access.project._id;
  }

  if (req.query.task) {
    const access = await getTaskForMember(
      req.query.task,
      req.user._id,
    );

    if (team && team.id !== access.team.id) {
      throw new AppError("Task not found", 404);
    }

    if (
      projectFilter &&
      toIdString(projectFilter) !== toIdString(access.project._id)
    ) {
      throw new AppError("Task not found", 404);
    }

    team = access.team;
    taskFilter = access.task._id;
  }

  let filter;

  if (team) {
    filter = { team: team._id };
  } else {
    const teams = await Team.find({ "members.user": req.user._id }).select(
      "_id",
    );
    filter = { team: { $in: teams.map((entry) => entry._id) } };
  }

  if (projectFilter) {
    filter.project = projectFilter;
  }

  if (taskFilter) {
    filter.task = taskFilter;
  }

  const [activities, total] = await Promise.all([
    Activity.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate(ACTIVITY_POPULATE),
    Activity.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: { activities },
    pagination: buildPagination(page, limit, total),
  });
};
