import Comment from "../models/Comment.js";
import { getTaskForMember } from "./taskAccessService.js";
import AppError from "../utils/AppError.js";

/**
 * Loads a comment only when its task is visible to the user. A comment on a
 * task from another team behaves exactly like a missing comment.
 */
export const getCommentForMember = async (commentId, userId) => {
  const comment = await Comment.findById(commentId);

  if (!comment) {
    throw new AppError("Comment not found", 404);
  }

  let access;

  try {
    access = await getTaskForMember(comment.task, userId);
  } catch (error) {
    if (error.statusCode === 404) {
      throw new AppError("Comment not found", 404);
    }

    throw error;
  }

  return { comment, ...access };
};
