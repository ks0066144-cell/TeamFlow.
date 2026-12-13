import Comment from "../models/Comment.js";
import { getCommentForMember } from "../services/commentAccessService.js";
import { recordActivity } from "../services/activityService.js";
import { notifyUsers } from "../services/notificationService.js";
import { getTaskForMember } from "../services/taskAccessService.js";
import { TEAM_MANAGER_ROLES } from "../services/teamAccessService.js";
import AppError from "../utils/AppError.js";
import { toIdString } from "../utils/schemaOptions.js";
import { buildPagination, getPagination } from "../utils/pagination.js";

const COMMENT_POPULATE = {
  path: "author",
  select: "name email avatarColor",
};

const populateComment = (comment) => comment.populate(COMMENT_POPULATE);

const serializeComment = (comment, userId, role) => {
  const authorId = toIdString(comment.author);
  const currentUserId = toIdString(userId);

  return {
    ...comment.toJSON(),
    canEdit: authorId === currentUserId,
    canDelete:
      authorId === currentUserId || TEAM_MANAGER_ROLES.includes(role),
  };
};

export const listComments = async (req, res) => {
  const { task, role } = await getTaskForMember(
    req.params.taskId,
    req.user._id,
  );
  const { page, limit, skip } = getPagination(req.query);
  const filter = { task: task._id };

  const [comments, total] = await Promise.all([
    Comment.find(filter)
      .sort({ createdAt: 1 })
      .skip(skip)
      .limit(limit)
      .populate(COMMENT_POPULATE),
    Comment.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: {
      comments: comments.map((comment) =>
        serializeComment(comment, req.user._id, role),
      ),
    },
    pagination: buildPagination(page, limit, total),
  });
};

export const createComment = async (req, res) => {
  const { task, project, team, role } = await getTaskForMember(
    req.params.taskId,
    req.user._id,
  );

  const comment = await Comment.create({
    task: task._id,
    author: req.user._id,
    body: req.body.body,
  });
  await populateComment(comment);

  await recordActivity({
    team: team._id,
    project: project._id,
    task: task._id,
    actor: req.user._id,
    action: "comment_added",
    message: `${req.user.name} commented on "${task.title}"`,
    metadata: { commentId: comment._id.toString() },
  });

  await notifyUsers({
    recipients: [task.assignee, task.createdBy].filter(Boolean),
    actor: req.user._id,
    type: "task_commented",
    title: "New task comment",
    message: `${req.user.name} commented on "${task.title}"`,
    link: `/tasks/${task._id}`,
    team: team._id,
    project: project._id,
    task: task._id,
  });

  res.status(201).json({
    success: true,
    message: "Comment added successfully",
    data: {
      comment: serializeComment(comment, req.user._id, role),
    },
  });
};

export const updateComment = async (req, res) => {
  const { comment, project, team, task, role } = await getCommentForMember(
    req.params.commentId,
    req.user._id,
  );

  if (toIdString(comment.author) !== toIdString(req.user._id)) {
    throw new AppError("You can only edit your own comments", 403);
  }

  comment.body = req.body.body;
  comment.editedAt = new Date();
  await comment.save();
  await populateComment(comment);

  await recordActivity({
    team: team._id,
    project: project._id,
    task: task._id,
    actor: req.user._id,
    action: "comment_edited",
    message: `${req.user.name} edited a comment on "${task.title}"`,
    metadata: { commentId: comment._id.toString() },
  });

  res.status(200).json({
    success: true,
    message: "Comment updated successfully",
    data: {
      comment: serializeComment(comment, req.user._id, role),
    },
  });
};

export const deleteComment = async (req, res) => {
  const { comment, project, team, task, role } = await getCommentForMember(
    req.params.commentId,
    req.user._id,
  );

  const isAuthor = toIdString(comment.author) === toIdString(req.user._id);

  if (!isAuthor && !TEAM_MANAGER_ROLES.includes(role)) {
    throw new AppError(
      "You do not have permission to delete this comment",
      403,
    );
  }

  await comment.deleteOne();

  await recordActivity({
    team: team._id,
    project: project._id,
    task: task._id,
    actor: req.user._id,
    action: "comment_deleted",
    message: `${req.user.name} deleted a comment on "${task.title}"`,
    metadata: { commentId: comment._id.toString() },
  });

  res.status(200).json({
    success: true,
    message: "Comment deleted successfully",
    data: { deleted: { comment: 1 } },
  });
};
