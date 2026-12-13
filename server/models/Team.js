import mongoose from "mongoose";

import {
  TEAM_ROLES,
  TEAM_ROLE_VALUES,
} from "../utils/constants.js";
import { baseSchemaOptions, toIdString } from "../utils/schemaOptions.js";

const teamMemberSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Team member user is required"],
    },
    role: {
      type: String,
      enum: {
        values: TEAM_ROLE_VALUES,
        message: "Invalid team role",
      },
      default: TEAM_ROLES.MEMBER,
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false },
);

const teamSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Team name is required"],
      trim: true,
      minlength: [2, "Team name must be at least 2 characters"],
      maxlength: [80, "Team name cannot exceed 80 characters"],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, "Description cannot exceed 500 characters"],
      default: "",
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Team owner is required"],
    },
    members: {
      type: [teamMemberSchema],
      default: [],
      validate: [
        {
          validator: (members) => Array.isArray(members) && members.length > 0,
          message: "Team must have at least one member",
        },
        {
          validator: (members) => {
            const ids = members
              .map((member) => member.user?.toString())
              .filter(Boolean);
            return new Set(ids).size === ids.length;
          },
          message: "A user can only appear once in a team",
        },
      ],
    },
  },
  baseSchemaOptions,
);

teamSchema.index({ "members.user": 1 });
teamSchema.index({ owner: 1, name: 1 });
teamSchema.index({ createdAt: -1 });

/**
 * Guarantees that the owner is present in `members` with the owner role.
 * If ownership changes, the previous owner is demoted to manager instead of
 * leaving two owners behind.
 */
teamSchema.pre("validate", function ensureOwnerMembership() {
  if (this.owner) {
    const ownerId = toIdString(this.owner);
    const ownerEntry = this.members.find(
      (member) => toIdString(member.user) === ownerId,
    );

    if (ownerEntry) {
      ownerEntry.role = TEAM_ROLES.OWNER;
    } else {
      this.members.unshift({
        user: this.owner,
        role: TEAM_ROLES.OWNER,
        joinedAt: new Date(),
      });
    }

    for (const member of this.members) {
      if (
        toIdString(member.user) !== ownerId &&
        member.role === TEAM_ROLES.OWNER
      ) {
        member.role = TEAM_ROLES.MANAGER;
      }
    }
  }
});

teamSchema.methods.getMemberRole = function getMemberRole(userId) {
  const targetId = toIdString(userId);
  const member = this.members.find(
    (entry) => toIdString(entry.user) === targetId,
  );

  return member?.role ?? null;
};

teamSchema.methods.hasRole = function hasRole(
  userId,
  allowedRoles = TEAM_ROLE_VALUES,
) {
  const role = this.getMemberRole(userId);
  return Boolean(role && allowedRoles.includes(role));
};

const Team = mongoose.model("Team", teamSchema);

export default Team;
