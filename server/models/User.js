import mongoose from "mongoose";
import bcrypt from "bcryptjs";

import { baseSchemaOptions } from "../utils/schemaOptions.js";

const BCRYPT_HASH_PATTERN = /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/;

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      minlength: [2, "Name must be at least 2 characters"],
      maxlength: [80, "Name cannot exceed 80 characters"],
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: [254, "Email cannot exceed 254 characters"],
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        "Please provide a valid email address",
      ],
    },
    /**
     * Always stores a bcrypt hash, never a plain password. The match rule
     * refuses accidental plain-text writes. Use User.hashPassword() first.
     */
    passwordHash: {
      type: String,
      required: [true, "Password is required"],
      select: false,
      match: [BCRYPT_HASH_PATTERN, "Password must be hashed before saving"],
    },
    bio: {
      type: String,
      trim: true,
      maxlength: [500, "Bio cannot exceed 500 characters"],
      default: "",
    },
    avatarColor: {
      type: String,
      trim: true,
      match: [/^#[0-9a-fA-F]{6}$/, "Avatar color must be a hex color"],
      default: "#6366f1",
    },
    notificationPreferences: {
      taskAssigned: { type: Boolean, default: true },
      taskStatusChanged: { type: Boolean, default: true },
      comments: { type: Boolean, default: true },
      projectUpdates: { type: Boolean, default: true },
      teamUpdates: { type: Boolean, default: true },
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
    /**
     * Incremented on password change. Tokens carry this version so older
     * cookies stop working immediately after a credential change.
     */
    tokenVersion: {
      type: Number,
      default: 0,
      min: 0,
      select: false,
    },
  },
  {
    ...baseSchemaOptions,
    toJSON: {
      virtuals: true,
      transform: (_document, returnedObject) => {
        delete returnedObject.passwordHash;
        delete returnedObject.tokenVersion;
        return returnedObject;
      },
    },
  },
);

userSchema.index({ name: 1 });

userSchema.statics.hashPassword = function hashPassword(plainPassword) {
  return bcrypt.hash(plainPassword, 12);
};

userSchema.methods.verifyPassword = function verifyPassword(plainPassword) {
  if (!plainPassword || !this.passwordHash) {
    return Promise.resolve(false);
  }

  return bcrypt.compare(plainPassword, this.passwordHash);
};

const User = mongoose.model("User", userSchema);

export default User;
