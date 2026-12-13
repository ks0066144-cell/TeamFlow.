import User from "../models/User.js";
import AppError from "../utils/AppError.js";
import { setAuthCookie } from "../utils/cookies.js";
import { signAuthToken } from "../utils/tokens.js";

const notificationKeys = [
  "taskAssigned",
  "taskStatusChanged",
  "comments",
  "projectUpdates",
  "teamUpdates",
];

export const getProfile = async (req, res) => {
  res.status(200).json({
    success: true,
    data: { user: req.user },
  });
};

export const updateProfile = async (req, res) => {
  const user = req.user;
  const { name, bio, avatarColor, notificationPreferences } = req.body;

  if (name !== undefined) {
    user.name = name;
  }

  if (bio !== undefined) {
    user.bio = bio;
  }

  if (avatarColor !== undefined) {
    user.avatarColor = avatarColor;
  }

  if (notificationPreferences && typeof notificationPreferences === "object") {
    for (const key of notificationKeys) {
      if (typeof notificationPreferences[key] === "boolean") {
        user.notificationPreferences[key] = notificationPreferences[key];
      }
    }
  }

  await user.save();

  res.status(200).json({
    success: true,
    message: "Profile updated successfully",
    data: { user },
  });
};

export const changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await User.findById(req.user._id).select(
    "+passwordHash +tokenVersion",
  );

  if (!user) {
    throw new AppError("This account no longer exists.", 401);
  }

  const passwordMatches = await user.verifyPassword(currentPassword);

  if (!passwordMatches) {
    throw new AppError("Current password is incorrect", 400);
  }

  if (currentPassword === newPassword) {
    throw new AppError(
      "New password must be different from the current password",
      400,
    );
  }

  user.passwordHash = await User.hashPassword(newPassword);
  user.tokenVersion = (user.tokenVersion ?? 0) + 1;

  await user.save();

  // The current device stays signed in with a fresh token; every older token
  // now fails the version check and is effectively signed out.
  const token = signAuthToken(user);
  setAuthCookie(res, token);

  res.status(200).json({
    success: true,
    message:
      "Password updated successfully. Other sessions have been signed out.",
    data: { user },
  });
};

/**
 * Exact-email lookup used when adding an existing registered user to a team.
 * Only public profile fields are returned.
 */
export const lookupUser = async (req, res) => {
  const email = req.query.email.trim().toLowerCase();
  const user = await User.findOne({ email }).select("name email avatarColor");

  if (!user) {
    throw new AppError("No registered user found with that email", 404);
  }

  res.status(200).json({
    success: true,
    data: { user },
  });
};
