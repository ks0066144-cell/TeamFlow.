import Comment from "../models/Comment.js";
import Task from "../models/Task.js";
import { TASK_STATUSES } from "../utils/constants.js";

/**
 * Returns total and completed task counts for a set of projects. Aggregating
 * once avoids a query per project on the project list endpoint.
 */
export const getTaskStatsByProjectIds = async (projectIds) => {
  if (!projectIds.length) {
    return new Map();
  }

  const rows = await Task.aggregate([
    { $match: { project: { $in: projectIds } } },
    {
      $group: {
        _id: "$project",
        taskCount: { $sum: 1 },
        completedTaskCount: {
          $sum: {
            $cond: [
              { $eq: ["$status", TASK_STATUSES.COMPLETED] },
              1,
              0,
            ],
          },
        },
      },
    },
  ]);

  return new Map(
    rows.map((row) => [
      row._id.toString(),
      {
        taskCount: row.taskCount,
        completedTaskCount: row.completedTaskCount,
      },
    ]),
  );
};

/** Returns comment counts for a set of tasks using one aggregation. */
export const getCommentCountsByTaskIds = async (taskIds) => {
  if (!taskIds.length) {
    return new Map();
  }

  const rows = await Comment.aggregate([
    { $match: { task: { $in: taskIds } } },
    { $group: { _id: "$task", commentCount: { $sum: 1 } } },
  ]);

  return new Map(
    rows.map((row) => [row._id.toString(), row.commentCount]),
  );
};
