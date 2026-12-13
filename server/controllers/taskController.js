import Task from "../models/Task.js";
import Team from "../models/Team.js";
import { recordActivity } from "../services/activityService.js";
import { deleteTaskCascade } from "../services/cascadeService.js";
import { notifyUsers } from "../services/notificationService.js";
import { getProjectForMember } from "../services/projectAccessService.js";
import {
  canModifyTask,
  getTaskForMember,
  getTaskForRole,
} from "../services/taskAccessService.js";
import {
  getTeamForMember,
  TEAM_MANAGER_ROLES,
} from "../services/teamAccessService.js";
import { getCommentCountsByTaskIds } from "../services/taskStatsService.js";
import AppError from "../utils/AppError.js";
import { TEAM_ROLES } from "../utils/constants.js";
import escapeRegex from "../utils/escapeRegex.js";
import { buildPagination, getPagination } from "../utils/pagination.js";
import { toIdString } from "../utils/schemaOptions.js";

const TASK_POPULATE = [
  { path: "project", select: "name status team" },
  { path: "team", select: "name" },
  { path: "assignee", select: "name email avatarColor" },
  { path: "createdBy", select: "name email avatarColor" },
];

const populateTask = (task) => task.populate(TASK_POPULATE);

const serializeTask = (
  task,
  currentUserId,
  currentUserRole,
  commentCount = 0,
) => ({
  ...task.toJSON(),
  currentUserRole,
  commentCount,
  canModify: canModifyTask(task, currentUserId, currentUserRole),
  canDelete: TEAM_MANAGER_ROLES.includes(currentUserRole),
});

const formatTaskStatus = (status) => status.replaceAll("_", " ");

const ensureAssigneeIsTeamMember = (team, assigneeId) => {
  if (!assigneeId) {
    return;
  }

  if (!team.getMemberRole(assigneeId)) {
    throw new AppError(
      "Assignee must be a member of the project team",
      422,
    );
  }
};

export const listTasks = async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const search = req.query.q?.trim();

  let teams;
  let projectFilter;

  if (req.query.team) {
    const team = await getTeamForMember(req.query.team, req.user._id);
    teams = [team];
  }

  if (req.query.project) {
    const access = await getProjectForMember(
      req.query.project,
      req.user._id,
    );

    if (teams && teams[0].id !== access.team.id) {
      throw new AppError("Project not found", 404);
    }

    teams = [access.team];
    projectFilter = access.project._id;
  }

  if (!teams) {
    teams = await Team.find({ "members.user": req.user._id }).select(
      "members",
    );
  }

  const teamIds = teams.map((team) => team._id);
  const roleByTeam = new Map(
    teams.map((team) => [
      team._id.toString(),
      team.getMemberRole(req.user._id),
    ]),
  );

  const filter = { team: { $in: teamIds } };

  if (projectFilter) {
    filter.project = projectFilter;
  }

  if (search) {
    const pattern = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ title: pattern }, { description: pattern }];
  }

  if (req.query.status) {
    filter.status = req.query.status;
  }

  if (req.query.priority) {
    filter.priority = req.query.priority;
  }

  if (req.query.assignee) {
    filter.assignee = req.query.assignee;
  }

  const [tasks, total] = await Promise.all([
    Task.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate(TASK_POPULATE),
    Task.countDocuments(filter),
  ]);

  const commentCounts = await getCommentCountsByTaskIds(
    tasks.map((task) => task._id),
  );

  res.status(200).json({
    success: true,
    data: {
      tasks: tasks.map((task) =>
        serializeTask(
          task,
          req.user._id,
          roleByTeam.get(toIdString(task.team)),
          commentCounts.get(task.id),
        ),
      ),
    },
    pagination: buildPagination(page, limit, total),
  });
};

export const getTask = async (req, res) => {
  const { task, role } = await getTaskForMember(
    req.params.taskId,
    req.user._id,
  );

  await populateTask(task);

  const commentCounts = await getCommentCountsByTaskIds([task._id]);

  res.status(200).json({
    success: true,
    data: {
      task: serializeTask(
        task,
        req.user._id,
        role,
        commentCounts.get(task.id),
      ),
    },
  });
};

export const createTask = async (req, res) => {
  const { project, team, role } = await getProjectForMember(
    req.body.project,
    req.user._id,
  );

  const assigneeId = req.body.assignee ?? null;

  if (assigneeId) {
    ensureAssigneeIsTeamMember(team, assigneeId);

    if (
      role === TEAM_ROLES.MEMBER &&
      toIdString(assigneeId) !== toIdString(req.user._id)
    ) {
      throw new AppError(
        "Members can only assign tasks to themselves",
        403,
      );
    }
  }

  const task = await Task.create({
    title: req.body.title,
    description: req.body.description,
    project: project._id,
    team: team._id,
    assignee: assigneeId,
    createdBy: req.user._id,
    status: req.body.status,
    priority: req.body.priority,
    dueDate: req.body.dueDate ?? null,
  });

  await recordActivity({
    team: team._id,
    project: project._id,
    task: task._id,
    actor: req.user._id,
    action: "task_created",
    message: `${req.user.name} created "${task.title}"`,
  });

  if (assigneeId) {
    await recordActivity({
      team: team._id,
      project: project._id,
      task: task._id,
      actor: req.user._id,
      action: "task_assigned",
      message: `${req.user.name} assigned "${task.title}"`,
      metadata: { assigneeId: toIdString(assigneeId) },
    });

    await notifyUsers({
      recipients: [assigneeId],
      actor: req.user._id,
      type: "task_assigned",
      title: "Task assigned",
      message: `${req.user.name} assigned "${task.title}" to you`,
      link: `/tasks/${task._id}`,
      team: team._id,
      project: project._id,
      task: task._id,
    });
  }

  await populateTask(task);

  res.status(201).json({
    success: true,
    message: "Task created successfully",
    data: {
      task: serializeTask(task, req.user._id, role),
    },
  });
};

export const updateTask = async (req, res) => {
  const { task, project, team, role } = await getTaskForMember(
    req.params.taskId,
    req.user._id,
  );

  if (!canModifyTask(task, req.user._id, role)) {
    throw new AppError(
      "You do not have permission to update this task",
      403,
    );
  }

  const previousAssignee = toIdString(task.assignee);
  const previousStatus = task.status;

  if (Object.hasOwn(req.body, "assignee")) {
    const assigneeId = req.body.assignee;

    if (assigneeId) {
      ensureAssigneeIsTeamMember(team, assigneeId);

      if (
        role === TEAM_ROLES.MEMBER &&
        toIdString(assigneeId) !== toIdString(req.user._id)
      ) {
        throw new AppError(
          "Members can only assign tasks to themselves",
          403,
        );
      }
    }

    task.assignee = assigneeId ?? null;
  }

  const editableFields = [
    "title",
    "description",
    "status",
    "priority",
    "dueDate",
  ];

  for (const field of editableFields) {
    if (req.body[field] !== undefined) {
      task[field] = req.body[field];
    }
  }

  await task.save();

  const currentAssignee = toIdString(task.assignee);
  const assigneeChanged = previousAssignee !== currentAssignee;
  const statusChanged = previousStatus !== task.status;

  if (assigneeChanged) {
    await recordActivity({
      team: team._id,
      project: project._id,
      task: task._id,
      actor: req.user._id,
      action: "task_assigned",
      message: task.assignee
        ? `${req.user.name} changed the assignee on "${task.title}"`
        : `${req.user.name} unassigned "${task.title}"`,
      metadata: { assigneeId: currentAssignee },
    });
  }

  if (statusChanged) {
    await recordActivity({
      team: team._id,
      project: project._id,
      task: task._id,
      actor: req.user._id,
      action: "task_status_changed",
      message: `${req.user.name} moved "${task.title}" to ${formatTaskStatus(task.status)}`,
      metadata: {
        previousStatus,
        status: task.status,
      },
    });
  }

  if (!assigneeChanged && !statusChanged) {
    await recordActivity({
      team: team._id,
      project: project._id,
      task: task._id,
      actor: req.user._id,
      action: "task_updated",
      message: `${req.user.name} updated "${task.title}"`,
    });
  }

  if (assigneeChanged && task.assignee) {
    await notifyUsers({
      recipients: [task.assignee],
      actor: req.user._id,
      type: "task_assigned",
      title: "Task assigned",
      message: `${req.user.name} assigned "${task.title}" to you`,
      link: `/tasks/${task._id}`,
      team: team._id,
      project: project._id,
      task: task._id,
    });
  }

  if (statusChanged) {
    await notifyUsers({
      recipients: [task.assignee, task.createdBy].filter(Boolean),
      actor: req.user._id,
      type: "task_status_changed",
      title: "Task status updated",
      message: `${req.user.name} moved "${task.title}" to ${formatTaskStatus(task.status)}`,
      link: `/tasks/${task._id}`,
      team: team._id,
      project: project._id,
      task: task._id,
    });
  }

  await populateTask(task);

  const commentCounts = await getCommentCountsByTaskIds([task._id]);

  res.status(200).json({
    success: true,
    message: "Task updated successfully",
    data: {
      task: serializeTask(
        task,
        req.user._id,
        role,
        commentCounts.get(task.id),
      ),
    },
  });
};

export const deleteTask = async (req, res) => {
  const { task, project, team } = await getTaskForRole(
    req.params.taskId,
    req.user._id,
    TEAM_MANAGER_ROLES,
  );

  const deleted = await deleteTaskCascade(task._id);

  await recordActivity({
    team: team._id,
    project: project._id,
    task: null,
    actor: req.user._id,
    action: "task_deleted",
    message: `${req.user.name} deleted "${task.title}"`,
    metadata: { taskId: task._id.toString(), title: task.title },
  });

  res.status(200).json({
    success: true,
    message: "Task deleted successfully",
    data: { deleted },
  });
};
