import mongoose from "mongoose";

import { baseSchemaOptions } from "../utils/schemaOptions.js";

const commentSchema = new mongoose.Schema(
  {
    task: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Task",
      required: [true, "Comment task is required"],
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Comment author is required"],
    },
    body: {
      type: String,
      required: [true, "Comment text is required"],
      trim: true,
      minlength: [1, "Comment cannot be empty"],
      maxlength: [2000, "Comment cannot exceed 2000 characters"],
    },
    editedAt: {
      type: Date,
      default: null,
    },
  },
  baseSchemaOptions,
);

commentSchema.index({ task: 1, createdAt: 1 });
commentSchema.index({ author: 1, createdAt: -1 });

commentSchema.virtual("isEdited").get(function isEdited() {
  return Boolean(this.editedAt);
});

const Comment = mongoose.model("Comment", commentSchema);

export default Comment;
