import mongoose from "mongoose";

import {
  PRIORITY_RANK,
  TASK_PRIORITIES,
  TASK_PRIORITY_VALUES,
  TASK_STATUSES,
  TASK_STATUS_VALUES,
} from "../utils/constants.js";
import { baseSchemaOptions } from "../utils/schemaOptions.js";

const taskSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Task title is required"],
      trim: true,
      minlength: [2, "Task title must be at least 2 characters"],
      maxlength: [140, "Task title cannot exceed 140 characters"],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [2000, "Description cannot exceed 2000 characters"],
      default: "",
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: [true, "Task project is required"],
    },
    /**
     * Team is stored alongside project so access checks can scope every task
     * query without an extra project lookup. The service layer keeps both
     * references consistent.
     */
    team: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Team",
      required: [true, "Task team is required"],
    },
    assignee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Task creator is required"],
    },
    status: {
      type: String,
      enum: {
        values: TASK_STATUS_VALUES,
        message: "Invalid task status",
      },
      default: TASK_STATUSES.TODO,
    },
    priority: {
      type: String,
      enum: {
        values: TASK_PRIORITY_VALUES,
        message: "Invalid task priority",
      },
      default: TASK_PRIORITIES.MEDIUM,
    },
    priorityRank: {
      type: Number,
      enum: [1, 2, 3, 4],
      default: PRIORITY_RANK.medium,
    },
    dueDate: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  baseSchemaOptions,
);

taskSchema.index({ project: 1, status: 1 });
taskSchema.index({ team: 1, status: 1 });
taskSchema.index({ assignee: 1, status: 1 });
taskSchema.index({ team: 1, dueDate: 1 });
taskSchema.index({ dueDate: 1 });
taskSchema.index({ createdBy: 1 });
taskSchema.index({ createdAt: -1 });
taskSchema.index({ title: "text", description: "text" });

taskSchema.pre("validate", function keepDerivedFieldsInSync() {
  if (this.priority && PRIORITY_RANK[this.priority] !== undefined) {
    this.priorityRank = PRIORITY_RANK[this.priority];
  }

  if (this.status === TASK_STATUSES.COMPLETED) {
    if (!this.completedAt) {
      this.completedAt = new Date();
    }
  } else {
    this.completedAt = null;
  }
});

taskSchema.virtual("isOverdue").get(function isOverdue() {
  return Boolean(
    this.dueDate &&
      this.status !== TASK_STATUSES.COMPLETED &&
      this.dueDate.getTime() < Date.now(),
  );
});

const Task = mongoose.model("Task", taskSchema);

export default Task;
