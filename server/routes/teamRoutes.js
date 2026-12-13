import { Router } from "express";

import {
  addMember,
  createTeam,
  getTeam,
  listTeams,
  removeMember,
  transferOwnership,
  updateMemberRole,
  updateTeam,
} from "../controllers/teamController.js";
import requireAuth from "../middleware/auth.js";
import validate from "../middleware/validate.js";
import asyncHandler from "../utils/asyncHandler.js";
import {
  addMemberValidators,
  createTeamValidators,
  listTeamsValidators,
  removeMemberValidators,
  teamIdValidators,
  transferOwnershipValidators,
  updateMemberRoleValidators,
  updateTeamValidators,
} from "../validators/teamValidators.js";

const router = Router();

router.use(requireAuth);

router.get("/", listTeamsValidators, validate, asyncHandler(listTeams));
router.post("/", createTeamValidators, validate, asyncHandler(createTeam));

router.get("/:teamId", teamIdValidators, validate, asyncHandler(getTeam));

router.patch(
  "/:teamId",
  updateTeamValidators,
  validate,
  asyncHandler(updateTeam),
);

router.post(
  "/:teamId/members",
  addMemberValidators,
  validate,
  asyncHandler(addMember),
);

router.patch(
  "/:teamId/members/:userId",
  updateMemberRoleValidators,
  validate,
  asyncHandler(updateMemberRole),
);

router.delete(
  "/:teamId/members/:userId",
  removeMemberValidators,
  validate,
  asyncHandler(removeMember),
);

router.patch(
  "/:teamId/owner",
  transferOwnershipValidators,
  validate,
  asyncHandler(transferOwnership),
);

export default router;
