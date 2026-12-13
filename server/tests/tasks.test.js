import { describe, expect, it } from "vitest";
import request from "supertest";

import app from "../app.js";
import {
  Activity,
  Comment,
  Notification,
  Task,
  User,
} from "../models/index.js";
import { signAuthToken } from "../utils/tokens.js";

const passwordHash = await User.hashPassword("Password123");
let userSequence = 0;
let teamSequence = 0;
let projectSequence = 0;
let taskSequence = 0;

const futureDate = (daysFromNow) =>
  new Date(Date.now() + daysFromNow * 86_400_000).toISOString();

const createUser = (label = "Test User") =>
  User.create({
    name: `${label} ${++userSequence}`,
    email: `taskuser${userSequence}@example.com`,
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

const createTeam = async (owner, overrides = {}) => {
  const response = await post(owner, "/api/teams", {
    name: `Task Team ${++teamSequence}`,
    ...overrides,
  });

  expect(response.status).toBe(201);
  return response.body.data.team;
};

const addMember = (actor, teamId, email, role) =>
  post(actor, `/api/teams/${teamId}/members`, {
    email,
    ...(role ? { role } : {}),
  });

const createProject = async (actor, teamId, overrides = {}) => {
  const response = await post(actor, "/api/projects", {
    team: teamId,
    name: `Task Project ${++projectSequence}`,
    startDate: futureDate(1),
    deadline: futureDate(30),
    ...overrides,
  });

  expect(response.status).toBe(201);
  return response.body.data.project;
};

const buildTaskPayload = (projectId, overrides = {}) => ({
  project: projectId,
  title: `Task ${++taskSequence}`,
  ...overrides,
});

const createTask = async (actor, projectId, overrides = {}) => {
  const response = await post(
    actor,
    "/api/tasks",
    buildTaskPayload(projectId, overrides),
  );

  expect(response.status).toBe(201);
  return response.body.data.task;
};

describe("Task creation and assignment", () => {
  it("creates tasks and enforces assignment rules", async () => {
    const owner = await createUser("Owner");
    const member = await createUser("Member");
    const secondMember = await createUser("Second Member");
    const outsider = await createUser("Outsider");
    const team = await createTeam(owner);
    const project = await createProject(owner, team.id);

    await addMember(owner, team.id, member.email);
    await addMember(owner, team.id, secondMember.email);

    const ownerTaskResponse = await post(
      owner,
      "/api/tasks",
      buildTaskPayload(project.id, {
        title: "Owner created task",
        description: "Assigned to another team member",
        assignee: secondMember.id,
        priority: "high",
        dueDate: futureDate(7),
      }),
    );

    expect(ownerTaskResponse.status).toBe(201);
    const ownerTask = ownerTaskResponse.body.data.task;
    expect(ownerTask.title).toBe("Owner created task");
    expect(ownerTask.project.id).toBe(project.id);
    expect(ownerTask.project.name).toBe(project.name);
    expect(ownerTask.team.id).toBe(team.id);
    expect(ownerTask.team.name).toBe(team.name);
    expect(ownerTask.assignee.id).toBe(secondMember.id);
    expect(ownerTask.createdBy.id).toBe(owner.id);
    expect(ownerTask.status).toBe("todo");
    expect(ownerTask.priority).toBe("high");
    expect(ownerTask.priorityRank).toBe(3);
    expect(ownerTask.completedAt).toBeNull();
    expect(ownerTask.isOverdue).toBe(false);
    expect(ownerTask.currentUserRole).toBe("owner");
    expect(ownerTask.commentCount).toBe(0);
    expect(ownerTask.canModify).toBe(true);
    expect(ownerTask.canDelete).toBe(true);

    const memberTaskResponse = await post(
      member,
      "/api/tasks",
      buildTaskPayload(project.id, {
        title: "Member self-assigned task",
        assignee: member.id,
        status: "in_progress",
      }),
    );

    expect(memberTaskResponse.status).toBe(201);
    const memberTask = memberTaskResponse.body.data.task;
    expect(memberTask.currentUserRole).toBe("member");
    expect(memberTask.assignee.id).toBe(member.id);
    expect(memberTask.canModify).toBe(true);
    expect(memberTask.canDelete).toBe(false);

    const memberCreatedTask = await createTask(member, project.id, {
      title: "Unassigned member task",
    });
    const memberUpdate = await patch(
      member,
      `/api/tasks/${memberCreatedTask.id}`,
      { title: "Updated by its creator" },
    );
    expect(memberUpdate.status).toBe(200);
    expect(memberUpdate.body.data.task.title).toBe("Updated by its creator");

    const memberAssignsOther = await post(
      member,
      "/api/tasks",
      buildTaskPayload(project.id, {
        title: "Member cannot assign others",
        assignee: secondMember.id,
      }),
    );
    expect(memberAssignsOther.status).toBe(403);

    const nonMemberAssignee = await post(
      owner,
      "/api/tasks",
      buildTaskPayload(project.id, {
        title: "Invalid assignee",
        assignee: outsider.id,
      }),
    );
    expect(nonMemberAssignee.status).toBe(422);

    const outsiderCreate = await post(
      outsider,
      "/api/tasks",
      buildTaskPayload(project.id, { title: "Outsider task" }),
    );
    expect(outsiderCreate.status).toBe(404);
  });

  it("validates task fields, ids, and filters", async () => {
    const owner = await createUser("Owner");
    const team = await createTeam(owner);
    const project = await createProject(owner, team.id);

    const missingTitle = await post(owner, "/api/tasks", {
      project: project.id,
    });
    expect(missingTitle.status).toBe(422);

    const invalidProject = await post(owner, "/api/tasks", {
      project: "not-an-id",
      title: "Invalid project",
    });
    expect(invalidProject.status).toBe(422);

    const invalidStatus = await post(
      owner,
      "/api/tasks",
      buildTaskPayload(project.id, { status: "unknown" }),
    );
    expect(invalidStatus.status).toBe(422);

    const invalidPriority = await post(
      owner,
      "/api/tasks",
      buildTaskPayload(project.id, { priority: "critical" }),
    );
    expect(invalidPriority.status).toBe(422);

    const invalidDueDate = await post(
      owner,
      "/api/tasks",
      buildTaskPayload(project.id, { dueDate: "not-a-date" }),
    );
    expect(invalidDueDate.status).toBe(422);

    const invalidAssignee = await post(
      owner,
      "/api/tasks",
      buildTaskPayload(project.id, { assignee: "not-an-id" }),
    );
    expect(invalidAssignee.status).toBe(422);

    const invalidTaskId = await get(owner, "/api/tasks/not-an-id");
    expect(invalidTaskId.status).toBe(422);

    const invalidFilter = await get(
      owner,
      "/api/tasks?status=unknown",
    );
    expect(invalidFilter.status).toBe(422);
  });
});

describe("Task listing and detail", () => {
  it("filters tasks by search, status, priority, assignee, project, and team", async () => {
    const owner = await createUser("Owner");
    const member = await createUser("Member");
    const outsider = await createUser("Outsider");
    const team = await createTeam(owner);
    const project = await createProject(owner, team.id, {
      name: "Main Project",
    });
    const secondProject = await createProject(owner, team.id, {
      name: "Second Project",
    });

    await addMember(owner, team.id, member.email);

    const alphaTask = await createTask(owner, project.id, {
      title: "Alpha bug",
      status: "todo",
      priority: "high",
      assignee: member.id,
    });
    await createTask(owner, project.id, {
      title: "Beta feature",
      status: "in_progress",
      priority: "low",
      assignee: owner.id,
    });
    await createTask(owner, project.id, {
      title: "Gamma docs",
      status: "completed",
      priority: "medium",
    });
    await createTask(owner, secondProject.id, {
      title: "Delta review",
      status: "todo",
      priority: "urgent",
      assignee: member.id,
    });

    await Comment.create({
      task: alphaTask.id,
      author: member.id,
      body: "A useful comment",
    });

    const all = await get(member, "/api/tasks");
    expect(all.status).toBe(200);
    expect(all.body.data.tasks).toHaveLength(4);
    expect(all.body.pagination).toMatchObject({
      page: 1,
      limit: 20,
      total: 4,
      pages: 1,
    });

    const alpha = all.body.data.tasks.find(
      (task) => task.title === "Alpha bug",
    );
    expect(alpha.commentCount).toBe(1);
    expect(alpha.currentUserRole).toBe("member");
    expect(alpha.canModify).toBe(true);
    expect(alpha.canDelete).toBe(false);

    const beta = all.body.data.tasks.find(
      (task) => task.title === "Beta feature",
    );
    expect(beta.canModify).toBe(false);

    const search = await get(member, "/api/tasks?q=Alpha");
    expect(search.body.data.tasks).toHaveLength(1);

    const inProgress = await get(
      member,
      "/api/tasks?status=in_progress",
    );
    expect(inProgress.body.data.tasks).toHaveLength(1);
    expect(inProgress.body.data.tasks[0].title).toBe("Beta feature");

    const highPriority = await get(member, "/api/tasks?priority=high");
    expect(highPriority.body.data.tasks).toHaveLength(1);
    expect(highPriority.body.data.tasks[0].title).toBe("Alpha bug");

    const assigned = await get(
      member,
      `/api/tasks?assignee=${member.id}`,
    );
    expect(assigned.body.data.tasks).toHaveLength(2);

    const byProject = await get(
      member,
      `/api/tasks?project=${project.id}`,
    );
    expect(byProject.body.data.tasks).toHaveLength(3);

    const byTeam = await get(member, `/api/tasks?team=${team.id}`);
    expect(byTeam.body.data.tasks).toHaveLength(4);

    const firstPage = await get(member, "/api/tasks?page=1&limit=2");
    expect(firstPage.body.data.tasks).toHaveLength(2);
    expect(firstPage.body.pagination).toMatchObject({
      page: 1,
      limit: 2,
      total: 4,
      pages: 2,
    });

    const secondPage = await get(member, "/api/tasks?page=2&limit=2");
    expect(secondPage.body.data.tasks).toHaveLength(2);

    const outsiderList = await get(outsider, "/api/tasks");
    expect(outsiderList.status).toBe(200);
    expect(outsiderList.body.data.tasks).toHaveLength(0);

    const outsiderProjectFilter = await get(
      outsider,
      `/api/tasks?project=${project.id}`,
    );
    expect(outsiderProjectFilter.status).toBe(404);

    const outsiderTeamFilter = await get(
      outsider,
      `/api/tasks?team=${team.id}`,
    );
    expect(outsiderTeamFilter.status).toBe(404);
  });

  it("returns task detail with comment count and permission flags", async () => {
    const owner = await createUser("Owner");
    const member = await createUser("Member");
    const outsider = await createUser("Outsider");
    const team = await createTeam(owner);
    const project = await createProject(owner, team.id);

    await addMember(owner, team.id, member.email);
    const task = await createTask(owner, project.id, {
      title: "Detail task",
      assignee: owner.id,
    });

    await Comment.create({
      task: task.id,
      author: member.id,
      body: "First comment",
    });

    const response = await get(member, `/api/tasks/${task.id}`);
    expect(response.status).toBe(200);
    expect(response.body.data.task.title).toBe("Detail task");
    expect(response.body.data.task.currentUserRole).toBe("member");
    expect(response.body.data.task.commentCount).toBe(1);
    expect(response.body.data.task.canModify).toBe(false);
    expect(response.body.data.task.canDelete).toBe(false);
    expect(response.body.data.task.project.name).toBe(project.name);
    expect(response.body.data.task.team.name).toBe(team.name);

    const outsiderView = await get(outsider, `/api/tasks/${task.id}`);
    expect(outsiderView.status).toBe(404);
  });
});

describe("Task updates and deletion", () => {
  it("enforces edit permissions and tracks completion", async () => {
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
      title: "Shared task",
      assignee: member.id,
    });

    const memberUpdate = await patch(
      member,
      `/api/tasks/${task.id}`,
      { title: "Updated by assignee", status: "in_progress" },
    );
    expect(memberUpdate.status).toBe(200);
    expect(memberUpdate.body.data.task.status).toBe("in_progress");
    expect(memberUpdate.body.data.task.canModify).toBe(true);
    expect(memberUpdate.body.data.task.canDelete).toBe(false);

    const memberReassign = await patch(
      member,
      `/api/tasks/${task.id}`,
      { assignee: secondMember.id },
    );
    expect(memberReassign.status).toBe(403);

    const ownerReassign = await patch(
      owner,
      `/api/tasks/${task.id}`,
      { assignee: secondMember.id, priority: "urgent" },
    );
    expect(ownerReassign.status).toBe(200);
    expect(ownerReassign.body.data.task.assignee.id).toBe(secondMember.id);
    expect(ownerReassign.body.data.task.priorityRank).toBe(4);

    const memberNowForbidden = await patch(
      member,
      `/api/tasks/${task.id}`,
      { status: "completed" },
    );
    expect(memberNowForbidden.status).toBe(403);

    const managerComplete = await patch(
      manager,
      `/api/tasks/${task.id}`,
      { status: "completed" },
    );
    expect(managerComplete.status).toBe(200);
    expect(managerComplete.body.data.task.completedAt).toBeTruthy();

    const reopen = await patch(
      owner,
      `/api/tasks/${task.id}`,
      { status: "todo" },
    );
    expect(reopen.status).toBe(200);
    expect(reopen.body.data.task.completedAt).toBeNull();

    const nonMemberAssignee = await patch(
      owner,
      `/api/tasks/${task.id}`,
      { assignee: outsider.id },
    );
    expect(nonMemberAssignee.status).toBe(422);

    const outsiderUpdate = await patch(
      outsider,
      `/api/tasks/${task.id}`,
      { title: "Outsider update" },
    );
    expect(outsiderUpdate.status).toBe(404);

    const invalidDueDate = await patch(
      owner,
      `/api/tasks/${task.id}`,
      { dueDate: "not-a-date" },
    );
    expect(invalidDueDate.status).toBe(422);

    const invalidStatus = await patch(
      owner,
      `/api/tasks/${task.id}`,
      { status: "unknown" },
    );
    expect(invalidStatus.status).toBe(422);
  });

  it("lets managers delete tasks and cascades comments, notifications, and activities", async () => {
    const owner = await createUser("Owner");
    const manager = await createUser("Manager");
    const member = await createUser("Member");
    const outsider = await createUser("Outsider");
    const team = await createTeam(owner);
    const project = await createProject(owner, team.id);

    await addMember(owner, team.id, manager.email, "manager");
    await addMember(owner, team.id, member.email);

    const task = await createTask(owner, project.id, {
      title: "Task to delete",
      assignee: member.id,
    });
    const otherTask = await createTask(owner, project.id, {
      title: "Task that stays",
    });

    const comment = await Comment.create({
      task: task.id,
      author: member.id,
      body: "Delete this comment",
    });
    const notification = await Notification.create({
      recipient: member.id,
      actor: owner.id,
      type: "task_assigned",
      title: "Task assigned",
      message: "You were assigned a task",
      team: team.id,
      task: task.id,
    });
    const activity = await Activity.create({
      team: team.id,
      project: project.id,
      task: task.id,
      actor: owner.id,
      action: "task_created",
      message: "A task was created",
    });

    const memberDelete = await remove(member, `/api/tasks/${task.id}`);
    expect(memberDelete.status).toBe(403);

    const outsiderDelete = await remove(
      outsider,
      `/api/tasks/${task.id}`,
    );
    expect(outsiderDelete.status).toBe(404);

    const response = await remove(manager, `/api/tasks/${task.id}`);
    expect(response.status).toBe(200);
    expect(response.body.data.deleted).toMatchObject({
      task: 1,
      comments: 1,
      notifications: 2,
      activities: 3,
    });

    expect(await Task.findById(task.id)).toBeNull();
    expect(await Comment.findById(comment.id)).toBeNull();
    expect(await Notification.findById(notification.id)).toBeNull();
    expect(await Activity.findById(activity.id)).toBeNull();
    expect(await Task.findById(otherTask.id)).not.toBeNull();
  });
});
