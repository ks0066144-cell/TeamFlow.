import mongoose from "mongoose";

import { NOTIFICATION_TYPES } from "../utils/constants.js";
import { baseSchemaOptions } from "../utils/schemaOptions.js";

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Notification recipient is required"],
    },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    type: {
      type: String,
      enum: {
        values: NOTIFICATION_TYPES,
        message: "Invalid notification type",
      },
      required: [true, "Notification type is required"],
    },
    title: {
      type: String,
      required: [true, "Notification title is required"],
      trim: true,
      maxlength: [140, "Notification title cannot exceed 140 characters"],
    },
    message: {
      type: String,
      required: [true, "Notification message is required"],
      trim: true,
      maxlength: [500, "Notification message cannot exceed 500 characters"],
    },
    link: {
      type: String,
      trim: true,
      maxlength: [300, "Notification link cannot exceed 300 characters"],
      match: [/^\//, "Notification link must be an internal path"],
      default: "/notifications",
    },
    team: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Team",
      default: null,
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
    readAt: {
      type: Date,
      default: null,
    },
  },
  baseSchemaOptions,
);

notificationSchema.index({ recipient: 1, readAt: 1, createdAt: -1 });
notificationSchema.index({ recipient: 1, createdAt: -1 });
notificationSchema.index({ task: 1 });
notificationSchema.index({ project: 1 });
notificationSchema.index({ team: 1 });

notificationSchema.virtual("isRead").get(function isRead() {
  return Boolean(this.readAt);
});

const Notification = mongoose.model("Notification", notificationSchema);

export default Notification;
