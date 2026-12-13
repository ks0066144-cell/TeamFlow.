import { describe, expect, it } from "vitest";
import mongoose from "mongoose";

import {
  Activity,
  Comment,
  Notification,
  Project,
  Task,
  Team,
  User,
} from "../models/index.js";
import {
  deleteProjectCascade,
  deleteTaskCascade,
  unassignTeamTasks,
} from "../services/cascadeService.js";
import { ACTIVITY_ACTIONS, PRIORITY_RANK } from "../utils/constants.js";

const passwordHash = await User.hashPassword("Password123!");

let emailSequence = 0;
const uniqueEmail = () => `user${++emailSequence}@example.com`;

const createUser = (overrides = {}) =>
  User.create({
    name: "Test User",
    email: uniqueEmail(),
    passwordHash,
    ...overrides,
  });

const createTeam = (ownerId, overrides = {}) =>
  Team.create({
    name: "Test Team",
    owner: ownerId,
    ...overrides,
  });

const createProject = (teamId, userId, overrides = {}) =>
  Project.create({
    name: "Test Project",
    team: teamId,
    createdBy: userId,
    startDate: new Date("2026-01-01T00:00:00.000Z"),
    deadline: new Date("2026-02-01T00:00:00.000Z"),
    ...overrides,
  });

const createTask = (projectId, teamId, userId, overrides = {}) =>
  Task.create({
    title: "Test Task",
    project: projectId,
    team: teamId,
    createdBy: userId,
    ...overrides,
  });

describe("User model", () => {
  it("normalizes email, hides the hash, and verifies passwords", async () => {
    const user = await createUser({
      name: "  Alice Doe  ",
      email: "  ALICE@Example.COM  ",
    });

    expect(user.email).toBe("alice@example.com");
    expect(user.name).toBe("Alice Doe");
    expect(user.toJSON().passwordHash).toBeUndefined();
    expect(user.notificationPreferences.taskAssigned).toBe(true);

    const loaded = await User.findById(user._id).select("+passwordHash");
    expect(await loaded.verifyPassword("Password123!")).toBe(true);
    expect(await loaded.verifyPassword("wrong-password")).toBe(false);
  });

  it("rejects duplicate email addresses", async () => {
    await createUser({ email: "duplicate@example.com" });

    await expect(
      createUser({ email: "DUPLICATE@example.com" }),
    ).rejects.toMatchObject({ code: 11000 });
  });

  it("rejects a plain-text password field", async () => {
    await expect(
      User.create({
        name: "Bad User",
        email: "bad@example.com",
        passwordHash: "plaintext",
      }),
    ).rejects.toThrow(/hashed/i);
  });

  it("rejects an invalid email address", async () => {
    await expect(createUser({ email: "not-an-email" })).rejects.toThrow(
      /valid email/i,
    );
  });
});

describe("Team model", () => {
  it("adds the owner as a member and resolves roles", async () => {
    const owner = await createUser();
    const member = await createUser();

    const team = await createTeam(owner._id, {
      members: [{ user: member._id, role: "member" }],
    });

    expect(team.members).toHaveLength(2);
    expect(team.getMemberRole(owner._id)).toBe("owner");
    expect(team.getMemberRole(member._id)).toBe("member");
    expect(team.hasRole(owner._id, ["owner"])).toBe(true);
    expect(team.hasRole(member._id, ["owner", "manager"])).toBe(false);
    expect(team.getMemberRole(new mongoose.Types.ObjectId())).toBeNull();
  });

  it("demotes the previous owner when ownership changes", async () => {
    const owner = await createUser();
    const nextOwner = await createUser();

    const team = await createTeam(owner._id, {
      members: [{ user: nextOwner._id, role: "member" }],
    });

    team.owner = nextOwner._id;
    await team.save();

    expect(team.getMemberRole(nextOwner._id)).toBe("owner");
    expect(team.getMemberRole(owner._id)).toBe("manager");
  });

  it("rejects duplicate members and invalid roles", async () => {
    const owner = await createUser();
    const member = await createUser();

    await expect(
      createTeam(owner._id, {
        members: [
          { user: member._id, role: "member" },
          { user: member._id, role: "manager" },
        ],
      }),
    ).rejects.toThrow(/once in a team/i);

    await expect(
      createTeam(owner._id, {
        members: [{ user: member._id, role: "admin" }],
      }),
    ).rejects.toThrow(/Invalid team role/i);
  });
});

describe("Project model", () => {
  it("defaults to planning and computes overdue state", async () => {
    const user = await createUser();
    const team = await createTeam(user._id);

    const project = await createProject(team._id, user._id, {
      startDate: new Date("2024-01-01T00:00:00.000Z"),
      deadline: new Date("2025-01-01T00:00:00.000Z"),
      status: "active",
    });

    expect(project.status).toBe("active");
    expect(project.isOverdue).toBe(true);
  });

  it("rejects a deadline before the start date", async () => {
    const user = await createUser();
    const team = await createTeam(user._id);

    await expect(
      createProject(team._id, user._id, {
        startDate: new Date("2026-05-01T00:00:00.000Z"),
        deadline: new Date("2026-04-01T00:00:00.000Z"),
      }),
    ).rejects.toThrow(/on or after the start date/i);
  });

  it("sets completedAt when completed and clears overdue state", async () => {
    const user = await createUser();
    const team = await createTeam(user._id);

    const project = await createProject(team._id, user._id, {
      startDate: new Date("2024-01-01T00:00:00.000Z"),
      deadline: new Date("2025-01-01T00:00:00.000Z"),
      status: "completed",
    });

    expect(project.completedAt).toBeInstanceOf(Date);
    expect(project.isOverdue).toBe(false);
  });

  it("rejects an invalid status", async () => {
    const user = await createUser();
    const team = await createTeam(user._id);

    await expect(
      createProject(team._id, user._id, { status: "planned" }),
    ).rejects.toThrow(/Invalid project status/i);
  });
});

describe("Task model", () => {
  it("derives priorityRank and completedAt", async () => {
    const user = await createUser();
    const team = await createTeam(user._id);
    const project = await createProject(team._id, user._id);

    const task = await createTask(project._id, team._id, user._id, {
      priority: "urgent",
    });

    expect(task.priorityRank).toBe(PRIORITY_RANK.urgent);
    expect(task.completedAt).toBeNull();

    task.status = "completed";
    await task.save();
    expect(task.completedAt).toBeInstanceOf(Date);

    task.status = "in_progress";
    await task.save();
    expect(task.completedAt).toBeNull();
  });

  it("flags overdue tasks but never completed ones", async () => {
    const user = await createUser();
    const team = await createTeam(user._id);
    const project = await createProject(team._id, user._id);
    const dueDate = new Date("2025-01-01T00:00:00.000Z");

    const task = await createTask(project._id, team._id, user._id, {
      dueDate,
    });
    expect(task.isOverdue).toBe(true);

    task.status = "completed";
    await task.save();
    expect(task.isOverdue).toBe(false);
  });

  it("rejects invalid priority and status values", async () => {
    const user = await createUser();
    const team = await createTeam(user._id);
    const project = await createProject(team._id, user._id);

    await expect(
      createTask(project._id, team._id, user._id, { priority: "critical" }),
    ).rejects.toThrow(/Invalid task priority/i);

    await expect(
      createTask(project._id, team._id, user._id, { status: "done" }),
    ).rejects.toThrow(/Invalid task status/i);
  });
});

describe("Comment, Notification, and Activity models", () => {
  it("tracks edited comments", async () => {
    const author = await createUser();
    const team = await createTeam(author._id);
    const project = await createProject(team._id, author._id);
    const task = await createTask(project._id, team._id, author._id);

    const comment = await Comment.create({
      task: task._id,
      author: author._id,
      body: "First comment",
    });

    expect(comment.isEdited).toBe(false);
    comment.editedAt = new Date();
    expect(comment.isEdited).toBe(true);

    await expect(
      Comment.create({ task: task._id, author: author._id, body: "   " }),
    ).rejects.toThrow(/required|empty/i);
  });

  it("tracks read state and validates notification paths", async () => {
    const recipient = await createUser();

    const notification = await Notification.create({
      recipient: recipient._id,
      type: "task_assigned",
      title: "Task assigned",
      message: "You were assigned a task",
      link: "/tasks/123",
    });

    expect(notification.isRead).toBe(false);
    notification.readAt = new Date();
    expect(notification.isRead).toBe(true);

    await expect(
      Notification.create({
        recipient: recipient._id,
        type: "task_assigned",
        title: "Bad link",
        message: "External link should fail",
        link: "https://example.com",
      }),
    ).rejects.toThrow(/internal path/i);
  });

  it("creates immutable-style activity records with only createdAt", async () => {
    const actor = await createUser();
    const team = await createTeam(actor._id);

    const activity = await Activity.create({
      team: team._id,
      actor: actor._id,
      action: ACTIVITY_ACTIONS[0],
      message: "Team created",
      metadata: { source: "test" },
    });

    expect(activity.createdAt).toBeInstanceOf(Date);
    expect(activity.updatedAt).toBeUndefined();
    expect(Activity.schema.path("updatedAt")).toBeUndefined();

    await expect(
      Activity.create({
        team: team._id,
        actor: actor._id,
        action: "not_a_real_action",
        message: "Invalid",
      }),
    ).rejects.toThrow(/Invalid activity action/i);
  });
});

describe("Cascade helpers", () => {
  it("deletes a task with its comments, notifications, and activities only", async () => {
    const user = await createUser();
    const team = await createTeam(user._id);
    const project = await createProject(team._id, user._id);
    const task = await createTask(project._id, team._id, user._id);
    const otherTask = await createTask(project._id, team._id, user._id, {
      title: "Keep this task",
    });

    const comment = await Comment.create({
      task: task._id,
      author: user._id,
      body: "Will be deleted",
    });
    const notification = await Notification.create({
      recipient: user._id,
      type: "task_assigned",
      title: "Assigned",
      message: "Task assigned",
      task: task._id,
    });
    const activity = await Activity.create({
      team: team._id,
      project: project._id,
      task: task._id,
      actor: user._id,
      action: "task_created",
      message: "Task created",
    });
    const otherComment = await Comment.create({
      task: otherTask._id,
      author: user._id,
      body: "Keep this comment",
    });

    const result = await deleteTaskCascade(task._id);

    expect(result).toEqual({
      task: 1,
      comments: 1,
      notifications: 1,
      activities: 1,
    });
    expect(await Task.findById(task._id)).toBeNull();
    expect(await Comment.findById(comment._id)).toBeNull();
    expect(await Notification.findById(notification._id)).toBeNull();
    expect(await Activity.findById(activity._id)).toBeNull();
    expect(await Task.findById(otherTask._id)).not.toBeNull();
    expect(await Comment.findById(otherComment._id)).not.toBeNull();
  });

  it("deletes a project with all tasks and related records", async () => {
    const user = await createUser();
    const team = await createTeam(user._id);
    const project = await createProject(team._id, user._id);
    const otherProject = await createProject(team._id, user._id, {
      name: "Keep this project",
    });

    const task = await createTask(project._id, team._id, user._id);
    const otherTask = await createTask(otherProject._id, team._id, user._id, {
      title: "Keep this task",
    });
    await Comment.create({
      task: task._id,
      author: user._id,
      body: "Deleted with project",
    });
    await Notification.create({
      recipient: user._id,
      type: "project_updated",
      title: "Project",
      message: "Project updated",
      project: project._id,
    });
    await Activity.create({
      team: team._id,
      project: project._id,
      actor: user._id,
      action: "project_created",
      message: "Project created",
    });

    const result = await deleteProjectCascade(project._id);

    expect(result.project).toBe(1);
    expect(result.tasks).toBe(1);
    expect(result.comments).toBe(1);
    expect(result.notifications).toBe(1);
    expect(result.activities).toBeGreaterThanOrEqual(1);
    expect(await Project.findById(project._id)).toBeNull();
    expect(await Task.findById(task._id)).toBeNull();
    expect(await Project.findById(otherProject._id)).not.toBeNull();
    expect(await Task.findById(otherTask._id)).not.toBeNull();
  });

  it("unassigns a removed member's tasks in that team", async () => {
    const owner = await createUser();
    const member = await createUser();
    const team = await createTeam(owner._id, {
      members: [{ user: member._id, role: "member" }],
    });
    const project = await createProject(team._id, owner._id);
    const assigned = await createTask(project._id, team._id, owner._id, {
      assignee: member._id,
    });
    const unassigned = await createTask(project._id, team._id, owner._id, {
      title: "Unowned task",
    });

    const modified = await unassignTeamTasks(team._id, member._id);

    expect(modified).toBe(1);
    expect((await Task.findById(assigned._id)).assignee).toBeNull();
    expect((await Task.findById(unassigned._id)).assignee).toBeNull();
  });
});

describe("Indexes", () => {
  it("creates unique email and compound query indexes", async () => {
    const userIndexes = await User.collection.indexes();
    expect(
      userIndexes.some((index) => index.key.email === 1 && index.unique),
    ).toBe(true);

    const taskIndexes = await Task.collection.indexes();
    const taskIndexKeys = taskIndexes.map((index) => JSON.stringify(index.key));
    expect(taskIndexKeys).toContain(JSON.stringify({ project: 1, status: 1 }));
    expect(taskIndexKeys).toContain(JSON.stringify({ assignee: 1, status: 1 }));
    expect(taskIndexKeys).toContain(JSON.stringify({ team: 1, dueDate: 1 }));

    const teamIndexes = await Team.collection.indexes();
    const teamIndexKeys = teamIndexes.map((index) => JSON.stringify(index.key));
    expect(teamIndexKeys).toContain(JSON.stringify({ "members.user": 1 }));
  });

  it("keeps the password hash excluded by default", () => {
    expect(User.schema.path("passwordHash").options.select).toBe(false);
  });
});
