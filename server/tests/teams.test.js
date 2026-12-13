import { describe, expect, it } from "vitest";
import request from "supertest";

import app from "../app.js";
import { Project, Task, User } from "../models/index.js";
import { signAuthToken } from "../utils/tokens.js";

const passwordHash = await User.hashPassword("Password123");
let userSequence = 0;
let teamSequence = 0;

const createUser = (label = "Test User") =>
  User.create({
    name: `${label} ${++userSequence}`,
    email: `teamuser${userSequence}@example.com`,
    passwordHash,
    bio: "Team API test user",
  });

const authHeader = (user) => ({
  Authorization: `Bearer ${signAuthToken(user)}`,
});

const get = (user, path) => request(app).get(path).set(authHeader(user));
const post = (user, path, body) =>
  request(app).post(path).set(authHeader(user)).send(body);
const patch = (user, path, body) =>
  request(app).patch(path).set(authHeader(user)).send(body);
const remove = (user, path) => request(app).delete(path).set(authHeader(user));

const createTeam = async (owner, overrides = {}) => {
  const response = await post(owner, "/api/teams", {
    name: `Team ${++teamSequence}`,
    description: "A test team",
    ...overrides,
  });

  expect(response.status).toBe(201);
  return response.body.data.team;
};

const findMember = (team, userId) =>
  team.members.find(
    (member) => (member.user.id ?? member.user._id) === userId,
  );

const addMember = (actor, teamId, email, role) =>
  post(actor, `/api/teams/${teamId}/members`, {
    email,
    ...(role ? { role } : {}),
  });

describe("Team creation, listing, and access", () => {
  it("creates a team with the creator as owner", async () => {
    const owner = await createUser("Owner");
    const response = await post(owner, "/api/teams", {
      name: "Product Team",
      description: "Builds the product",
    });

    expect(response.status).toBe(201);
    const team = response.body.data.team;
    expect(team.name).toBe("Product Team");
    expect(team.owner.id).toBe(owner.id);
    expect(team.memberCount).toBe(1);
    expect(team.currentUserRole).toBe("owner");
    expect(team.projectCount).toBe(0);
    expect(findMember(team, owner.id).role).toBe("owner");
    expect(findMember(team, owner.id).user.email).toBe(owner.email);
    expect(findMember(team, owner.id).user.passwordHash).toBeUndefined();
  });

  it("lists only teams the user belongs to and hides others", async () => {
    const owner = await createUser("Owner");
    const outsider = await createUser("Outsider");
    const team = await createTeam(owner, { name: "Private Team" });

    const ownerList = await get(owner, "/api/teams");
    expect(ownerList.status).toBe(200);
    expect(ownerList.body.data.teams).toHaveLength(1);
    expect(ownerList.body.data.teams[0].id).toBe(team.id);
    expect(ownerList.body.data.teams[0].currentUserRole).toBe("owner");
    expect(ownerList.body.pagination.total).toBe(1);

    const outsiderList = await get(outsider, "/api/teams");
    expect(outsiderList.status).toBe(200);
    expect(outsiderList.body.data.teams).toHaveLength(0);

    const outsiderDetail = await get(outsider, `/api/teams/${team.id}`);
    expect(outsiderDetail.status).toBe(404);

    const outsiderUpdate = await patch(outsider, `/api/teams/${team.id}`, {
      name: "Hijacked",
    });
    expect(outsiderUpdate.status).toBe(404);
  });

  it("returns populated members and project count to team members", async () => {
    const owner = await createUser("Owner");
    const member = await createUser("Member");
    const team = await createTeam(owner);

    await addMember(owner, team.id, member.email).expect(200);
    await Project.create({
      name: "Team Project",
      team: team.id,
      createdBy: owner.id,
      startDate: new Date("2026-01-01T00:00:00.000Z"),
      deadline: new Date("2027-01-01T00:00:00.000Z"),
    });

    const response = await get(member, `/api/teams/${team.id}`);
    expect(response.status).toBe(200);
    expect(response.body.data.team.memberCount).toBe(2);
    expect(response.body.data.team.projectCount).toBe(1);
    expect(response.body.data.team.currentUserRole).toBe("member");
    expect(
      response.body.data.team.members.map((entry) => entry.user.email),
    ).toContain(member.email);
  });

  it("validates input, ids, and authentication", async () => {
    const owner = await createUser("Owner");

    const unauthenticated = await request(app).get("/api/teams");
    expect(unauthenticated.status).toBe(401);

    const invalidTeam = await post(owner, "/api/teams", { name: "A" });
    expect(invalidTeam.status).toBe(422);
    expect(
      invalidTeam.body.errors.some((error) => error.field === "name"),
    ).toBe(true);

    const invalidId = await get(owner, "/api/teams/not-an-id");
    expect(invalidId.status).toBe(422);
  });
});

describe("Team member management", () => {
  it("lets owners and managers add members with allowed roles", async () => {
    const owner = await createUser("Owner");
    const manager = await createUser("Manager");
    const member = await createUser("Member");
    const anotherManager = await createUser("Another Manager");
    const team = await createTeam(owner);

    const addManager = await addMember(
      owner,
      team.id,
      manager.email,
      "manager",
    );
    expect(addManager.status).toBe(200);
    expect(findMember(addManager.body.data.team, manager.id).role).toBe(
      "manager",
    );

    const managerAddsMember = await addMember(manager, team.id, member.email);
    expect(managerAddsMember.status).toBe(200);
    expect(findMember(managerAddsMember.body.data.team, member.id).role).toBe(
      "member",
    );

    const managerAddsManager = await addMember(
      manager,
      team.id,
      anotherManager.email,
      "manager",
    );
    expect(managerAddsManager.status).toBe(403);

    const duplicate = await addMember(owner, team.id, member.email);
    expect(duplicate.status).toBe(409);

    const unknownUser = await addMember(
      owner,
      team.id,
      "missing@example.com",
    );
    expect(unknownUser.status).toBe(404);

    const ownerRoleAttempt = await addMember(
      owner,
      team.id,
      anotherManager.email,
      "owner",
    );
    expect(ownerRoleAttempt.status).toBe(422);
  });

  it("restricts role changes to the owner", async () => {
    const owner = await createUser("Owner");
    const member = await createUser("Member");
    const secondMember = await createUser("Second Member");
    const outsider = await createUser("Outsider");
    const team = await createTeam(owner);

    await addMember(owner, team.id, member.email);
    await addMember(owner, team.id, secondMember.email);

    const memberAttempt = await patch(
      member,
      `/api/teams/${team.id}/members/${secondMember.id}`,
      { role: "manager" },
    );
    expect(memberAttempt.status).toBe(403);

    const promote = await patch(
      owner,
      `/api/teams/${team.id}/members/${member.id}`,
      { role: "manager" },
    );
    expect(promote.status).toBe(200);
    expect(findMember(promote.body.data.team, member.id).role).toBe("manager");

    const managerAttempt = await patch(
      member,
      `/api/teams/${team.id}/members/${secondMember.id}`,
      { role: "manager" },
    );
    expect(managerAttempt.status).toBe(403);

    const invalidRole = await patch(
      owner,
      `/api/teams/${team.id}/members/${secondMember.id}`,
      { role: "owner" },
    );
    expect(invalidRole.status).toBe(422);

    const ownerSelfDemote = await patch(
      owner,
      `/api/teams/${team.id}/members/${owner.id}`,
      { role: "manager" },
    );
    expect(ownerSelfDemote.status).toBe(400);

    const missingMember = await patch(
      owner,
      `/api/teams/${team.id}/members/${outsider.id}`,
      { role: "manager" },
    );
    expect(missingMember.status).toBe(404);
  });

  it("enforces manager and owner removal rules", async () => {
    const owner = await createUser("Owner");
    const managerOne = await createUser("Manager One");
    const managerTwo = await createUser("Manager Two");
    const member = await createUser("Member");
    const team = await createTeam(owner);

    await addMember(owner, team.id, managerOne.email, "manager");
    await addMember(owner, team.id, managerTwo.email, "manager");
    await addMember(owner, team.id, member.email);

    const managerRemovesMember = await remove(
      managerOne,
      `/api/teams/${team.id}/members/${member.id}`,
    );
    expect(managerRemovesMember.status).toBe(200);
    expect(findMember(managerRemovesMember.body.data.team, member.id)).toBe(
      undefined,
    );

    const managerRemovesManager = await remove(
      managerOne,
      `/api/teams/${team.id}/members/${managerTwo.id}`,
    );
    expect(managerRemovesManager.status).toBe(403);

    const managerRemovesOwner = await remove(
      managerOne,
      `/api/teams/${team.id}/members/${owner.id}`,
    );
    expect(managerRemovesOwner.status).toBe(403);

    const ownerRemovesManager = await remove(
      owner,
      `/api/teams/${team.id}/members/${managerTwo.id}`,
    );
    expect(ownerRemovesManager.status).toBe(200);

    const ownerRemovesSelf = await remove(
      owner,
      `/api/teams/${team.id}/members/${owner.id}`,
    );
    expect(ownerRemovesSelf.status).toBe(403);

    const missingRemoval = await remove(
      owner,
      `/api/teams/${team.id}/members/${member.id}`,
    );
    expect(missingRemoval.status).toBe(404);
  });

  it("unassigns a removed member's tasks", async () => {
    const owner = await createUser("Owner");
    const member = await createUser("Member");
    const team = await createTeam(owner);

    await addMember(owner, team.id, member.email);
    const project = await Project.create({
      name: "Task Project",
      team: team.id,
      createdBy: owner.id,
      startDate: new Date("2026-01-01T00:00:00.000Z"),
      deadline: new Date("2027-01-01T00:00:00.000Z"),
    });
    const task = await Task.create({
      title: "Assigned task",
      project: project.id,
      team: team.id,
      createdBy: owner.id,
      assignee: member.id,
    });

    const response = await remove(
      owner,
      `/api/teams/${team.id}/members/${member.id}`,
    );
    expect(response.status).toBe(200);

    const reloaded = await Task.findById(task.id);
    expect(reloaded.assignee).toBeNull();

    const memberAccess = await get(member, `/api/teams/${team.id}`);
    expect(memberAccess.status).toBe(404);
  });

  it("transfers ownership and updates roles correctly", async () => {
    const owner = await createUser("Owner");
    const member = await createUser("Member");
    const outsider = await createUser("Outsider");
    const team = await createTeam(owner);

    await addMember(owner, team.id, member.email);

    const transfer = await patch(owner, `/api/teams/${team.id}/owner`, {
      userId: member.id,
    });
    expect(transfer.status).toBe(200);
    expect(transfer.body.data.team.owner.id).toBe(member.id);
    expect(findMember(transfer.body.data.team, member.id).role).toBe("owner");
    expect(findMember(transfer.body.data.team, owner.id).role).toBe("manager");

    const previousOwnerAttempt = await patch(
      owner,
      `/api/teams/${team.id}/owner`,
      { userId: owner.id },
    );
    expect(previousOwnerAttempt.status).toBe(403);

    const selfTransfer = await patch(member, `/api/teams/${team.id}/owner`, {
      userId: member.id,
    });
    expect(selfTransfer.status).toBe(400);

    const outsiderTransfer = await patch(
      member,
      `/api/teams/${team.id}/owner`,
      { userId: outsider.id },
    );
    expect(outsiderTransfer.status).toBe(404);

    const newOwnerChangesRole = await patch(
      member,
      `/api/teams/${team.id}/members/${owner.id}`,
      { role: "member" },
    );
    expect(newOwnerChangesRole.status).toBe(200);
    expect(findMember(newOwnerChangesRole.body.data.team, owner.id).role).toBe(
      "member",
    );
  });

  it("allows owners and managers to edit team details", async () => {
    const owner = await createUser("Owner");
    const manager = await createUser("Manager");
    const member = await createUser("Member");
    const outsider = await createUser("Outsider");
    const team = await createTeam(owner);

    await addMember(owner, team.id, manager.email, "manager");
    await addMember(owner, team.id, member.email);

    const managerUpdate = await patch(manager, `/api/teams/${team.id}`, {
      name: "Renamed by manager",
      description: "Updated description",
    });
    expect(managerUpdate.status).toBe(200);
    expect(managerUpdate.body.data.team.name).toBe("Renamed by manager");

    const memberUpdate = await patch(member, `/api/teams/${team.id}`, {
      name: "Renamed by member",
    });
    expect(memberUpdate.status).toBe(403);

    const outsiderUpdate = await patch(outsider, `/api/teams/${team.id}`, {
      name: "Renamed by outsider",
    });
    expect(outsiderUpdate.status).toBe(404);
  });

  it("blocks non-members and read-only members from management actions", async () => {
    const owner = await createUser("Owner");
    const member = await createUser("Member");
    const outsider = await createUser("Outsider");
    const team = await createTeam(owner);

    await addMember(owner, team.id, member.email);

    const outsiderAdd = await addMember(outsider, team.id, member.email);
    expect(outsiderAdd.status).toBe(404);

    const outsiderRoleChange = await patch(
      outsider,
      `/api/teams/${team.id}/members/${member.id}`,
      { role: "manager" },
    );
    expect(outsiderRoleChange.status).toBe(404);

    const outsiderRemove = await remove(
      outsider,
      `/api/teams/${team.id}/members/${member.id}`,
    );
    expect(outsiderRemove.status).toBe(404);

    const outsiderTransfer = await patch(
      outsider,
      `/api/teams/${team.id}/owner`,
      { userId: outsider.id },
    );
    expect(outsiderTransfer.status).toBe(404);

    const memberAdd = await addMember(
      member,
      team.id,
      "nobody@example.com",
    );
    expect(memberAdd.status).toBe(403);

    const memberDelete = await remove(
      member,
      `/api/teams/${team.id}/members/${owner.id}`,
    );
    expect(memberDelete.status).toBe(403);
  });
});

describe("Team search and user lookup", () => {
  it("searches teams and paginates results", async () => {
    const owner = await createUser("Owner");
    await createTeam(owner, { name: "Alpha Squad" });
    await createTeam(owner, { name: "Beta Squad" });
    await createTeam(owner, { name: "Gamma Squad" });

    const search = await get(owner, "/api/teams?q=Alpha");
    expect(search.status).toBe(200);
    expect(search.body.data.teams).toHaveLength(1);
    expect(search.body.data.teams[0].name).toBe("Alpha Squad");

    const firstPage = await get(owner, "/api/teams?page=1&limit=2");
    expect(firstPage.status).toBe(200);
    expect(firstPage.body.data.teams).toHaveLength(2);
    expect(firstPage.body.pagination).toMatchObject({
      page: 1,
      limit: 2,
      total: 3,
      pages: 2,
    });

    const secondPage = await get(owner, "/api/teams?page=2&limit=2");
    expect(secondPage.body.data.teams).toHaveLength(1);
  });

  it("looks up registered users by exact email with public fields only", async () => {
    const requester = await createUser("Requester");
    const target = await createUser("Target");

    const found = await get(
      requester,
      `/api/users/lookup?email=${encodeURIComponent(target.email.toUpperCase())}`,
    );
    expect(found.status).toBe(200);
    expect(found.body.data.user.email).toBe(target.email);
    expect(found.body.data.user.name).toBe(target.name);
    expect(found.body.data.user.bio).toBeUndefined();
    expect(found.body.data.user.passwordHash).toBeUndefined();

    const missing = await get(
      requester,
      "/api/users/lookup?email=nobody@example.com",
    );
    expect(missing.status).toBe(404);

    const unauthorised = await request(app).get(
      "/api/users/lookup?email=nobody@example.com",
    );
    expect(unauthorised.status).toBe(401);
  });
});
