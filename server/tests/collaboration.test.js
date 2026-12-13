import { describe, expect, it } from "vitest";
import request from "supertest";

import app from "../app.js";
import { Activity, Notification, User } from "../models/index.js";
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
    email: `collabuser${userSequence}@example.com`,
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
    name: `Collab Team ${++teamSequence}`,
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
    name: `Collab Project ${++projectSequence}`,
    startDate: futureDate(1),
    deadline: futureDate(30),
    ...overrides,
  });

  expect(response.status).toBe(201);
  return response.body.data.project;
};

const createTask = async (actor, projectId, overrides = {}) => {
  const response = await post(actor, "/api/tasks", {
    project: projectId,
    title: `Collab Task ${++taskSequence}`,
    ...overrides,
  });

  expect(response.status).toBe(201);
  return response.body.data.task;
};

const inbox = (user) => get(user, "/api/notifications");

describe("Task notifications", () => {
  it("notifies assignees, creators, and comment participants without notifying the actor", async () => {
    const owner = await createUser("Owner");
    const member = await createUser("Member");
    const team = await createTeam(owner);
    const project = await createProject(owner, team.id);

    await addMember(owner, team.id, member.email);
    const task = await createTask(owner, project.id, {
      title: "Notification task",
      assignee: member.id,
    });

    const memberAfterAssignment = await inbox(member);
    expect(memberAfterAssignment.body.pagination.total).toBe(2);
    const assignmentNotification =
      memberAfterAssignment.body.data.notifications.find(
        (notification) => notification.type === "task_assigned",
      );
    expect(assignmentNotification).toMatchObject({
      type: "task_assigned",
      title: "Task assigned",
    });
    expect(assignmentNotification.actor.id).toBe(owner.id);

    const ownerAfterCreate = await inbox(owner);
    expect(ownerAfterCreate.body.pagination.total).toBe(0);

    await patch(member, `/api/tasks/${task.id}`, {
      status: "in_progress",
    }).expect(200);

    const ownerAfterStatus = await inbox(owner);
    expect(ownerAfterStatus.body.pagination.total).toBe(1);
    expect(ownerAfterStatus.body.data.notifications[0].type).toBe(
      "task_status_changed",
    );

    await patch(owner, `/api/tasks/${task.id}`, {
      status: "in_review",
    }).expect(200);

    const memberAfterStatus = await inbox(member);
    expect(memberAfterStatus.body.pagination.total).toBe(3);
    expect(
      memberAfterStatus.body.data.notifications.map(
        (notification) => notification.type,
      ),
    ).toContain("task_status_changed");

    await post(member, `/api/tasks/${task.id}/comments`, {
      body: "Member comment",
    }).expect(201);

    const ownerAfterComment = await inbox(owner);
    expect(ownerAfterComment.body.pagination.total).toBe(2);
    expect(
      ownerAfterComment.body.data.notifications.map(
        (notification) => notification.type,
      ),
    ).toContain("task_commented");

    await post(owner, `/api/tasks/${task.id}/comments`, {
      body: "Owner reply",
    }).expect(201);

    const memberBeforePreference = await inbox(member);
    expect(memberBeforePreference.body.pagination.total).toBe(4);

    await User.updateOne(
      { _id: member._id },
      { $set: { "notificationPreferences.taskStatusChanged": false } },
    );

    await patch(owner, `/api/tasks/${task.id}`, {
      status: "completed",
    }).expect(200);

    const memberAfterPreference = await inbox(member);
    expect(memberAfterPreference.body.pagination.total).toBe(4);
    expect(
      await Notification.countDocuments({
        recipient: member._id,
        type: "task_status_changed",
      }),
    ).toBe(1);
  });
});

describe("Notification inbox", () => {
  it("lists, reads, and deletes only the current user's notifications", async () => {
    const recipient = await createUser("Recipient");
    const actor = await createUser("Actor");
    const other = await createUser("Other");

    await Notification.create([
      {
        recipient: recipient._id,
        actor: actor._id,
        type: "task_assigned",
        title: "Task assigned",
        message: "A task was assigned to you",
      },
      {
        recipient: recipient._id,
        actor: actor._id,
        type: "project_updated",
        title: "Project updated",
        message: "A project changed",
      },
      {
        recipient: recipient._id,
        actor: actor._id,
        type: "team_member_added",
        title: "Team added",
        message: "You joined a team",
      },
      {
        recipient: recipient._id,
        actor: actor._id,
        type: "task_commented",
        title: "Old comment",
        message: "An older read notification",
        readAt: new Date(),
      },
    ]);
    await Notification.create({
      recipient: other._id,
      actor: actor._id,
      type: "task_assigned",
      title: "Someone else's notification",
      message: "This must not appear",
    });

    const firstPage = await get(
      recipient,
      "/api/notifications?page=1&limit=2",
    );
    expect(firstPage.status).toBe(200);
    expect(firstPage.body.data.notifications).toHaveLength(2);
    expect(firstPage.body.data.unreadCount).toBe(3);
    expect(firstPage.body.pagination).toMatchObject({
      page: 1,
      limit: 2,
      total: 4,
      pages: 2,
    });
    expect(
      firstPage.body.data.notifications.every(
        (notification) => notification.recipient === recipient.id,
      ),
    ).toBe(true);

    const unread = await get(recipient, "/api/notifications?unread=true");
    expect(unread.body.pagination.total).toBe(3);
    expect(unread.body.data.unreadCount).toBe(3);

    const unreadCount = await get(
      recipient,
      "/api/notifications/unread-count",
    );
    expect(unreadCount.body.data.unreadCount).toBe(3);

    const target = await Notification.findOne({
      recipient: recipient._id,
      readAt: null,
    });
    const marked = await patch(
      recipient,
      `/api/notifications/${target.id}/read`,
    );
    expect(marked.status).toBe(200);
    expect(marked.body.data.notification.isRead).toBe(true);
    expect(marked.body.data.notification.readAt).toBeTruthy();

    const otherMark = await patch(
      other,
      `/api/notifications/${target.id}/read`,
    );
    expect(otherMark.status).toBe(404);

    const markAll = await patch(recipient, "/api/notifications/read-all");
    expect(markAll.status).toBe(200);
    expect(markAll.body.data.updated).toBe(2);

    const cleared = await get(
      recipient,
      "/api/notifications/unread-count",
    );
    expect(cleared.body.data.unreadCount).toBe(0);

    const deleteTarget = await remove(
      recipient,
      `/api/notifications/${target.id}`,
    );
    expect(deleteTarget.status).toBe(200);
    expect(await Notification.findById(target.id)).toBeNull();

    const otherDelete = await remove(
      other,
      `/api/notifications/${target.id}`,
    );
    expect(otherDelete.status).toBe(404);

    const otherList = await get(other, "/api/notifications");
    expect(otherList.body.pagination.total).toBe(1);

    const invalidId = await patch(
      recipient,
      "/api/notifications/not-an-id/read",
    );
    expect(invalidId.status).toBe(422);

    const invalidFilter = await get(
      recipient,
      "/api/notifications?unread=maybe",
    );
    expect(invalidFilter.status).toBe(422);
  });
});

describe("Activity feed", () => {
  it("records real task, comment, project, and team events and scopes the feed", async () => {
    const owner = await createUser("Owner");
    const member = await createUser("Member");
    const outsider = await createUser("Outsider");
    const team = await createTeam(owner, { name: "Activity Team" });
    const project = await createProject(owner, team.id, {
      name: "Activity Project",
    });

    await addMember(owner, team.id, member.email);
    const task = await createTask(owner, project.id, {
      title: "Activity Task",
      assignee: member.id,
    });

    await patch(owner, `/api/projects/${project.id}`, {
      name: "Activity Project Updated",
    }).expect(200);
    await patch(owner, `/api/tasks/${task.id}`, {
      status: "in_progress",
    }).expect(200);
    await post(member, `/api/tasks/${task.id}/comments`, {
      body: "Activity comment",
    }).expect(201);

    const feed = await get(member, `/api/activities?team=${team.id}`);
    expect(feed.status).toBe(200);
    expect(feed.body.pagination.total).toBe(8);
    const actions = feed.body.data.activities.map(
      (activity) => activity.action,
    );
    expect(actions).toEqual(
      expect.arrayContaining([
        "team_created",
        "team_member_added",
        "project_created",
        "project_updated",
        "task_created",
        "task_assigned",
        "task_status_changed",
        "comment_added",
      ]),
    );

    const taskCreated = feed.body.data.activities.find(
      (activity) => activity.action === "task_created",
    );
    expect(taskCreated.actor.name).toBe(owner.name);
    expect(taskCreated.team.name).toBe(team.name);
    expect(taskCreated.project.name).toBe("Activity Project Updated");
    expect(taskCreated.task.title).toBe("Activity Task");

    const projectFeed = await get(
      member,
      `/api/activities?project=${project.id}`,
    );
    expect(projectFeed.body.pagination.total).toBe(6);

    const taskFeed = await get(
      member,
      `/api/activities?task=${task.id}`,
    );
    expect(taskFeed.body.pagination.total).toBe(4);

    const paged = await get(
      member,
      `/api/activities?team=${team.id}&page=1&limit=3`,
    );
    expect(paged.body.data.activities).toHaveLength(3);
    expect(paged.body.pagination).toMatchObject({
      page: 1,
      limit: 3,
      total: 8,
      pages: 3,
    });

    const outsiderFeed = await get(outsider, "/api/activities");
    expect(outsiderFeed.status).toBe(200);
    expect(outsiderFeed.body.data.activities).toHaveLength(0);

    const outsiderProject = await get(
      outsider,
      `/api/activities?project=${project.id}`,
    );
    expect(outsiderProject.status).toBe(404);

    const outsiderTask = await get(
      outsider,
      `/api/activities?task=${task.id}`,
    );
    expect(outsiderTask.status).toBe(404);

    await remove(owner, `/api/tasks/${task.id}`).expect(200);

    const afterTaskDelete = await get(
      member,
      `/api/activities?team=${team.id}`,
    );
    const deletedTaskActivity = afterTaskDelete.body.data.activities.find(
      (activity) => activity.action === "task_deleted",
    );
    expect(deletedTaskActivity).toBeTruthy();
    expect(deletedTaskActivity.task).toBeNull();
    expect(deletedTaskActivity.metadata.taskId).toBe(task.id);
    expect(afterTaskDelete.body.pagination.total).toBe(5);

    const deletedTaskFilter = await get(
      member,
      `/api/activities?task=${task.id}`,
    );
    expect(deletedTaskFilter.status).toBe(404);

    await remove(owner, `/api/projects/${project.id}`).expect(200);

    const afterProjectDelete = await get(
      member,
      `/api/activities?team=${team.id}`,
    );
    expect(afterProjectDelete.body.pagination.total).toBe(3);
    const deletedProjectActivity =
      afterProjectDelete.body.data.activities.find(
        (activity) => activity.action === "project_deleted",
      );
    expect(deletedProjectActivity).toBeTruthy();
    expect(deletedProjectActivity.project).toBeNull();
    expect(deletedProjectActivity.metadata.projectId).toBe(project.id);

    const deletedProjectFilter = await get(
      member,
      `/api/activities?project=${project.id}`,
    );
    expect(deletedProjectFilter.status).toBe(404);
  });
});

describe("Team and project notifications", () => {
  it("notifies members about team roles, ownership, removals, and project updates", async () => {
    const owner = await createUser("Owner");
    const member = await createUser("Member");
    const team = await createTeam(owner);
    const project = await createProject(owner, team.id);

    await addMember(owner, team.id, member.email).expect(200);
    await patch(owner, `/api/teams/${team.id}`, {
      name: "Renamed Team",
    }).expect(200);
    await patch(owner, `/api/teams/${team.id}/members/${member.id}`, {
      role: "manager",
    }).expect(200);

    await patch(member, `/api/projects/${project.id}`, {
      name: "Updated by manager",
    }).expect(200);

    await patch(owner, `/api/teams/${team.id}/owner`, {
      userId: member.id,
    }).expect(200);

    const memberInbox = await inbox(member);
    expect(
      memberInbox.body.data.notifications.map(
        (notification) => notification.type,
      ),
    ).toEqual(
      expect.arrayContaining([
        "team_member_added",
        "team_role_changed",
        "team_ownership_transferred",
      ]),
    );

    const ownerInboxBeforeRemoval = await inbox(owner);
    expect(
      ownerInboxBeforeRemoval.body.data.notifications.map(
        (notification) => notification.type,
      ),
    ).toContain("project_updated");

    await remove(
      member,
      `/api/teams/${team.id}/members/${owner.id}`,
    ).expect(200);

    const ownerInboxAfterRemoval = await inbox(owner);
    expect(
      ownerInboxAfterRemoval.body.data.notifications.map(
        (notification) => notification.type,
      ),
    ).toEqual(
      expect.arrayContaining(["project_updated", "team_member_removed"]),
    );

    const activities = await get(
      member,
      `/api/activities?team=${team.id}`,
    );
    expect(activities.status).toBe(200);
    expect(
      activities.body.data.activities.map((activity) => activity.action),
    ).toEqual(
      expect.arrayContaining([
        "team_created",
        "team_updated",
        "team_member_added",
        "team_role_changed",
        "project_created",
        "project_updated",
        "team_ownership_transferred",
        "team_member_removed",
      ]),
    );

    const removedOwnerActivities = await get(
      owner,
      `/api/activities?team=${team.id}`,
    );
    expect(removedOwnerActivities.status).toBe(404);
  });
});
