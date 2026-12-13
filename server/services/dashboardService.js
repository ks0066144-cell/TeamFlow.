import Activity from "../models/Activity.js";
import Notification from "../models/Notification.js";
import Project from "../models/Project.js";
import Task from "../models/Task.js";
import Team from "../models/Team.js";
import { getTaskStatsByProjectIds } from "./taskStatsService.js";
import {
  PROJECT_STATUSES,
  TASK_PRIORITY_VALUES,
  TASK_STATUSES,
  TASK_STATUS_VALUES,
} from "../utils/constants.js";
import { toIdString } from "../utils/schemaOptions.js";

const UPCOMING_TASK_LIMIT = 5;
const RECENT_PROJECT_LIMIT = 5;
const RECENT_ACTIVITY_LIMIT = 8;
const DUE_SOON_DAYS = 7;

const TASK_POPULATE = [
  { path: "project", select: "name status team" },
  { path: "team", select: "name" },
  { path: "assignee", select: "name email avatarColor" },
  { path: "createdBy", select: "name email avatarColor" },
];

const ACTIVITY_POPULATE = [
  { path: "actor", select: "name email avatarColor" },
  { path: "team", select: "name" },
  { path: "project", select: "name" },
  { path: "task", select: "title status" },
];

const buildBreakdown = (key, values, rows) => {
  const counts = new Map(rows.map((row) => [row._id, row.count]));

  return values.map((value) => ({
    [key]: value,
    count: counts.get(value) ?? 0,
  }));
};

/**
 * Builds one dashboard payload from the teams the user belongs to. Every query
 * is scoped to those team ids so dashboard metrics never leak another team's
 * projects, tasks, activity, or notifications.
 */
export const buildDashboardForUser = async (userId) => {
  const teams = await Team.find({ "members.user": userId }).select(
    "name members",
  );
  const teamIds = teams.map((team) => team._id);
  const roleByTeam = new Map(
    teams.map((team) => [
      team._id.toString(),
      team.getMemberRole(userId),
    ]),
  );

  const now = new Date();
  const dueSoonCutoff = new Date(
    now.getTime() + DUE_SOON_DAYS * 86_400_000,
  );
  const teamFilter = { team: { $in: teamIds } };
  const openTaskFilter = {
    ...teamFilter,
    status: { $ne: TASK_STATUSES.COMPLETED },
  };
  const myTaskFilter = { ...teamFilter, assignee: userId };

  const [
    projects,
    activeProjects,
    tasks,
    completedTasks,
    overdueTasks,
    dueSoonTasks,
    assignedToMe,
    myOpenTasks,
    myOverdueTasks,
    myDueSoonTasks,
    unreadNotifications,
    statusRows,
    priorityRows,
    upcomingTasks,
    recentProjects,
    recentActivity,
  ] = await Promise.all([
    Project.countDocuments(teamFilter),
    Project.countDocuments({
      ...teamFilter,
      status: PROJECT_STATUSES.ACTIVE,
    }),
    Task.countDocuments(teamFilter),
    Task.countDocuments({
      ...teamFilter,
      status: TASK_STATUSES.COMPLETED,
    }),
    Task.countDocuments({
      ...openTaskFilter,
      dueDate: { $ne: null, $lt: now },
    }),
    Task.countDocuments({
      ...openTaskFilter,
      dueDate: { $gte: now, $lte: dueSoonCutoff },
    }),
    Task.countDocuments(myTaskFilter),
    Task.countDocuments({
      ...myTaskFilter,
      status: { $ne: TASK_STATUSES.COMPLETED },
    }),
    Task.countDocuments({
      ...myTaskFilter,
      status: { $ne: TASK_STATUSES.COMPLETED },
      dueDate: { $ne: null, $lt: now },
    }),
    Task.countDocuments({
      ...myTaskFilter,
      status: { $ne: TASK_STATUSES.COMPLETED },
      dueDate: { $gte: now, $lte: dueSoonCutoff },
    }),
    Notification.countDocuments({
      recipient: userId,
      readAt: null,
    }),
    Task.aggregate([
      { $match: teamFilter },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    Task.aggregate([
      { $match: teamFilter },
      { $group: { _id: "$priority", count: { $sum: 1 } } },
    ]),
    Task.find({
      ...myTaskFilter,
      status: { $ne: TASK_STATUSES.COMPLETED },
      dueDate: { $ne: null },
    })
      .sort({ dueDate: 1 })
      .limit(UPCOMING_TASK_LIMIT)
      .populate(TASK_POPULATE),
    Project.find(teamFilter)
      .sort({ updatedAt: -1 })
      .limit(RECENT_PROJECT_LIMIT)
      .populate([
        { path: "team", select: "name" },
        { path: "createdBy", select: "name email avatarColor" },
      ]),
    Activity.find(teamFilter)
      .sort({ createdAt: -1 })
      .limit(RECENT_ACTIVITY_LIMIT)
      .populate(ACTIVITY_POPULATE),
  ]);

  const projectStats = await getTaskStatsByProjectIds(
    recentProjects.map((project) => project._id),
  );
  const projectProgress = recentProjects.map((project) => {
    const stats = projectStats.get(project.id) ?? {};
    const taskCount = stats.taskCount ?? 0;
    const completedTaskCount = stats.completedTaskCount ?? 0;

    return {
      ...project.toJSON(),
      currentUserRole: roleByTeam.get(toIdString(project.team)),
      taskCount,
      completedTaskCount,
      progress:
        taskCount === 0
          ? 0
          : Math.round((completedTaskCount / taskCount) * 100),
    };
  });

  return {
    generatedAt: now.toISOString(),
    stats: {
      teams: teams.length,
      projects,
      activeProjects,
      tasks,
      completedTasks,
      openTasks: tasks - completedTasks,
      overdueTasks,
      dueSoonTasks,
      assignedToMe,
      myOpenTasks,
      myOverdueTasks,
      myDueSoonTasks,
      unreadNotifications,
    },
    taskStatusBreakdown: buildBreakdown(
      "status",
      TASK_STATUS_VALUES,
      statusRows,
    ),
    taskPriorityBreakdown: buildBreakdown(
      "priority",
      TASK_PRIORITY_VALUES,
      priorityRows,
    ),
    upcomingTasks,
    projectProgress,
    recentActivity,
  };
};
