import mongoose from "mongoose";

import { ACTIVITY_ACTIONS } from "../utils/constants.js";
import { baseSchemaOptions } from "../utils/schemaOptions.js";

const activitySchema = new mongoose.Schema(
  {
    team: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Team",
      required: [true, "Activity team is required"],
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      default: null,
    },
    task: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Task",
      default: null,
    },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Activity actor is required"],
    },
    action: {
      type: String,
      enum: {
        values: ACTIVITY_ACTIONS,
        message: "Invalid activity action",
      },
      required: [true, "Activity action is required"],
    },
    message: {
      type: String,
      required: [true, "Activity message is required"],
      trim: true,
      maxlength: [500, "Activity message cannot exceed 500 characters"],
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({}),
    },
  },
  {
    ...baseSchemaOptions,
    timestamps: { createdAt: true, updatedAt: false },
  },
);

activitySchema.index({ team: 1, createdAt: -1 });
activitySchema.index({ project: 1, createdAt: -1 });
activitySchema.index({ task: 1, createdAt: -1 });
activitySchema.index({ actor: 1, createdAt: -1 });

const Activity = mongoose.model("Activity", activitySchema);

export default Activity;
