import mongoose from "mongoose";

import {
  PROJECT_STATUSES,
  PROJECT_STATUS_VALUES,
} from "../utils/constants.js";
import { baseSchemaOptions } from "../utils/schemaOptions.js";

const projectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Project name is required"],
      trim: true,
      minlength: [2, "Project name must be at least 2 characters"],
      maxlength: [100, "Project name cannot exceed 100 characters"],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [2000, "Description cannot exceed 2000 characters"],
      default: "",
    },
    team: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Team",
      required: [true, "Project team is required"],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Project creator is required"],
    },
    status: {
      type: String,
      enum: {
        values: PROJECT_STATUS_VALUES,
        message: "Invalid project status",
      },
      default: PROJECT_STATUSES.PLANNING,
    },
    startDate: {
      type: Date,
      default: Date.now,
    },
    deadline: {
      type: Date,
      required: [true, "Project deadline is required"],
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  baseSchemaOptions,
);

projectSchema.index({ team: 1, status: 1 });
projectSchema.index({ team: 1, deadline: 1 });
projectSchema.index({ deadline: 1 });
projectSchema.index({ createdBy: 1 });
projectSchema.index({ createdAt: -1 });

projectSchema.pre("validate", function validateProjectDates() {
  if (
    this.startDate &&
    this.deadline &&
    this.deadline.getTime() < this.startDate.getTime()
  ) {
    this.invalidate(
      "deadline",
      "Project deadline must be on or after the start date",
    );
  }

  if (this.status === PROJECT_STATUSES.COMPLETED) {
    if (!this.completedAt) {
      this.completedAt = new Date();
    }
  } else {
    this.completedAt = null;
  }
});

projectSchema.virtual("isOverdue").get(function isOverdue() {
  return Boolean(
    this.deadline &&
      this.status !== PROJECT_STATUSES.COMPLETED &&
      this.deadline.getTime() < Date.now(),
  );
});

const Project = mongoose.model("Project", projectSchema);

export default Project;
