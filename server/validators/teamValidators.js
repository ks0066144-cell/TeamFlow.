import { body, param, query } from "express-validator";

import { TEAM_ROLES } from "../utils/constants.js";

const teamIdParam = param("teamId").isMongoId().withMessage("Invalid team id");

const userIdParam = param("userId")
  .isMongoId()
  .withMessage("Invalid user id");

export const createTeamValidators = [
  body("name")
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage("Team name must be between 2 and 80 characters"),
  body("description")
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage("Description cannot exceed 500 characters"),
];

export const updateTeamValidators = [
  teamIdParam,
  body("name")
    .optional()
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage("Team name must be between 2 and 80 characters"),
  body("description")
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage("Description cannot exceed 500 characters"),
];

export const listTeamsValidators = [
  query("q")
    .optional()
    .trim()
    .isLength({ max: 80 })
    .withMessage("Search text cannot exceed 80 characters"),
  query("page").optional().isInt({ min: 1 }).withMessage("Page must be 1 or more"),
  query("limit")
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage("Limit must be between 1 and 100"),
];

export const teamIdValidators = [teamIdParam];

export const addMemberValidators = [
  teamIdParam,
  body("email")
    .trim()
    .toLowerCase()
    .isEmail()
    .withMessage("Please provide a valid email address"),
  body("role")
    .optional()
    .isIn([TEAM_ROLES.MEMBER, TEAM_ROLES.MANAGER])
    .withMessage("Role must be manager or member"),
];

export const updateMemberRoleValidators = [
  teamIdParam,
  userIdParam,
  body("role")
    .isIn([TEAM_ROLES.MEMBER, TEAM_ROLES.MANAGER])
    .withMessage("Role must be manager or member"),
];

export const removeMemberValidators = [teamIdParam, userIdParam];

export const transferOwnershipValidators = [
  teamIdParam,
  body("userId").isMongoId().withMessage("Invalid user id"),
];
