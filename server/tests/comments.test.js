import { describe, expect, it } from "vitest";
import request from "supertest";

import app from "../app.js";
import { Activity, Comment, User } from "../models/index.js";
import { signAuthToken } from "../utils/tokens.js";

const passwordHash = await User.hashPassword("Password123");
let userSequence = 0;
let teamSequence = 0;
let taskSequence = 0;

const futureDate = (daysFromNow) =>
  new Date(Date.now() + daysFromNow * 86_400_000).toISOString();

const createUser = (label = "Test User") =>
  User.create({
    name: `${label} ${++userSequence}`,
    email: `commentuser${userSequence}@example.com`,
    passwordHash,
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

const createTeam = async (owner) => {
  const response = await post(owner, "/api/teams", {
    name: `Comment Team ${++teamSequence}`,
  });

  expect(response.status).toBe(201);
  return response.body.data.team;
};

const addMember = (actor, teamId, email, role) =>
  post(actor, `/api/teams/${teamId}/members`, {
    email,
    ...(role ? { role } : {}),
  });

const createProject = async (actor, teamId) => {
  const response = await post(actor, "/api/projects", {
    team: teamId,
    name: `Comment Project ${teamSequence}`,
    startDate: futureDate(1),
    deadline: futureDate(30),
  });

  expect(response.status).toBe(201);
  return response.body.data.project;
};

const createTask = async (actor, projectId, overrides = {}) => {
  const response = await post(actor, "/api/tasks", {
    project: projectId,
    title: `Comment Task ${++taskSequence}`,
    ...overrides,
  });

  expect(response.status).toBe(201);
  return response.body.data.task;
};

describe("Comment creation and listing", () => {
  it("adds comments, updates task comment counts, and scopes reads to members", async () => {
    const owner = await createUser("Owner");
    const member = await createUser("Member");
    const outsider = await createUser("Outsider");
    const team = await createTeam(owner);
    const project = await createProject(owner, team.id);

    await addMember(owner, team.id, member.email);
    const task = await createTask(owner, project.id, {
      title: "Commented task",
      assignee: member.id,
    });

    const memberComment = await post(
      member,
      `/api/tasks/${task.id}/comments`,
      { body: "  Looks good to me  " },
    );
    expect(memberComment.status).toBe(201);
    expect(memberComment.body.data.comment.body).toBe("Looks good to me");
    expect(memberComment.body.data.comment.author.id).toBe(member.id);
    expect(memberComment.body.data.comment.canEdit).toBe(true);
    expect(memberComment.body.data.comment.canDelete).toBe(true);
    expect(memberComment.body.data.comment.isEdited).toBe(false);

    const ownerComment = await post(
      owner,
      `/api/tasks/${task.id}/comments`,
      { body: "Thanks for the review" },
    );
    expect(ownerComment.status).toBe(201);
    expect(ownerComment.body.data.comment.canDelete).toBe(true);

    const firstPage = await get(
      member,
      `/api/tasks/${task.id}/comments?page=1&limit=1`,
    );
    expect(firstPage.status).toBe(200);
    expect(firstPage.body.data.comments).toHaveLength(1);
    expect(firstPage.body.data.comments[0].body).toBe("Looks good to me");
    expect(firstPage.body.data.comments[0].canEdit).toBe(true);
    expect(firstPage.body.pagination).toMatchObject({
      page: 1,
      limit: 1,
      total: 2,
      pages: 2,
    });

    const secondPage = await get(
      member,
      `/api/tasks/${task.id}/comments?page=2&limit=1`,
    );
    expect(secondPage.body.data.comments).toHaveLength(1);
    expect(secondPage.body.data.comments[0].body).toBe(
      "Thanks for the review",
    );
    expect(secondPage.body.data.comments[0].canEdit).toBe(false);
    expect(secondPage.body.data.comments[0].canDelete).toBe(false);

    const detail = await get(owner, `/api/tasks/${task.id}`);
    expect(detail.body.data.task.commentCount).toBe(2);

    const outsiderList = await get(
      outsider,
      `/api/tasks/${task.id}/comments`,
    );
    expect(outsiderList.status).toBe(404);

    const invalidBody = await post(
      member,
      `/api/tasks/${task.id}/comments`,
      { body: "   " },
    );
    expect(invalidBody.status).toBe(422);

    const activities = await Activity.find({
      task: task.id,
      action: "comment_added",
    });
    expect(activities).toHaveLength(2);
    expect(activities[0].message).toContain("commented");
  });
});

describe("Comment editing and deletion", () => {
  it("lets authors edit and lets authors or managers delete comments", async () => {
    const owner = await createUser("Owner");
    const manager = await createUser("Manager");
    const member = await createUser("Member");
    const secondMember = await createUser("Second Member");
    const outsider = await createUser("Outsider");
    const team = await createTeam(owner);
    const project = await createProject(owner, team.id);

    await addMember(owner, team.id, manager.email, "manager");
    await addMember(owner, team.id, member.email);
    await addMember(owner, team.id, secondMember.email);

    const task = await createTask(owner, project.id, {
      title: "Discussion task",
      assignee: member.id,
    });

    const created = await post(member, `/api/tasks/${task.id}/comments`, {
      body: "First version",
    });
    const commentId = created.body.data.comment.id;

    const managerEdit = await patch(
      manager,
      `/api/comments/${commentId}`,
      { body: "Manager edit attempt" },
    );
    expect(managerEdit.status).toBe(403);

    const edited = await patch(member, `/api/comments/${commentId}`, {
      body: "Updated comment text",
    });
    expect(edited.status).toBe(200);
    expect(edited.body.data.comment.body).toBe("Updated comment text");
    expect(edited.body.data.comment.editedAt).toBeTruthy();
    expect(edited.body.data.comment.isEdited).toBe(true);

    const deleted = await remove(member, `/api/comments/${commentId}`);
    expect(deleted.status).toBe(200);
    expect(await Comment.findById(commentId)).toBeNull();

    const detailAfterDelete = await get(owner, `/api/tasks/${task.id}`);
    expect(detailAfterDelete.body.data.task.commentCount).toBe(0);

    const secondComment = await post(
      secondMember,
      `/api/tasks/${task.id}/comments`,
      { body: "Another member's comment" },
    );
    const secondCommentId = secondComment.body.data.comment.id;

    const memberDelete = await remove(
      member,
      `/api/comments/${secondCommentId}`,
    );
    expect(memberDelete.status).toBe(403);

    const outsiderDelete = await remove(
      outsider,
      `/api/comments/${secondCommentId}`,
    );
    expect(outsiderDelete.status).toBe(404);

    const managerDelete = await remove(
      manager,
      `/api/comments/${secondCommentId}`,
    );
    expect(managerDelete.status).toBe(200);
    expect(await Comment.findById(secondCommentId)).toBeNull();

    const invalidId = await patch(owner, "/api/comments/not-an-id", {
      body: "Invalid",
    });
    expect(invalidId.status).toBe(422);

    const invalidEdit = await patch(owner, `/api/comments/${commentId}`, {
      body: " ",
    });
    expect(invalidEdit.status).toBe(422);

    const actions = await Activity.find({ task: task.id }).distinct("action");
    expect(actions).toContain("comment_added");
    expect(actions).toContain("comment_edited");
    expect(actions).toContain("comment_deleted");
  });
});
