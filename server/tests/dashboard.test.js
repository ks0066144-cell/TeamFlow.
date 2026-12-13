import { describe, expect, it } from "vitest";
import request from "supertest";

import app from "../app.js";
import {
  Activity,
  Notification,
  Project,
  Task,
  Team,
  User,
} from "../models/index.js";
import { signAuthToken } from "../utils/tokens.js";

const passwordHash = await User.hashPassword("Password123");
let userSequence = 0;
let teamSequence = 0;
let projectSequence = 0;
let taskSequence = 0;

const day = 86_400_000;

const createUser = (label = "Test User") =>
  User.create({
    name: `${label} ${++userSequence}`,
    email: `dashboarduser${userSequence}@example.com`,
    passwordHash,
  });

const authHeader = (user) => ({
  Authorization: `Bearer ${signAuthToken(user)}`,
});

const get = (user, path) => request(app).get(path).set(authHeader(user));

const createTeam = (owner, member = null) =>
  Team.create({
    name: `Dashboard Team ${++teamSequence}`,
    owner: owner._id,
    members: member ? [{ user: member._id }] : [],
  });

const createProject = (owner, team, overrides = {}) =>
  Project.create({
    name: `Dashboard Project ${++projectSequence}`,
    team: team._id,
    createdBy: owner._id,
    status: "active",
    startDate: new Date(Date.now() - day),
    deadline: new Date(Date.now() + 14 * day),
    ...overrides,
  });

const createTask = (owner, team, project, overrides = {}) =>
  Task.create({
    title: `Dashboard Task ${++taskSequence}`,
    team: team._id,
    project: project._id,
    createdBy: owner._id,
    ...overrides,
  });

describe("Dashboard summary", () => {
  it("returns scoped metrics, breakdowns, deadlines, project progress, and activity", async () => {
    const owner = await createUser("Owner");
    const member = await createUser("Member");
    const outsider = await createUser("Outsider");
    const otherOwner = await createUser("Other Owner");

    const team = await createTeam(owner, member);
    const project = await createProject(owner, team);

    const overdueTask = await createTask(owner, team, project, {
      title: "Overdue member task",
      assignee: member._id,
      status: "todo",
      priority: "medium",
      dueDate: new Date(Date.now() - 2 * day),
    });
    const dueSoonTask = await createTask(owner, team, project, {
      title: "Due soon member task",
      assignee: member._id,
      status: "in_progress",
      priority: "high",
      dueDate: new Date(Date.now() + 2 * day),
    });
    await createTask(owner, team, project, {
      title: "Completed member task",
      assignee: member._id,
      status: "completed",
      priority: "low",
      dueDate: new Date(Date.now() - 5 * day),
    });
    await createTask(owner, team, project, {
      title: "Unassigned urgent task",
      status: "todo",
      priority: "urgent",
    });

    const otherTeam = await createTeam(otherOwner);
    const otherProject = await createProject(otherOwner, otherTeam);
    await createTask(otherOwner, otherTeam, otherProject, {
      title: "Other team task",
      assignee: otherOwner._id,
      dueDate: new Date(Date.now() - day),
    });

    await Notification.create([
      {
        recipient: member._id,
        actor: owner._id,
        type: "task_assigned",
        title: "Unread notification",
        message: "This one is unread",
        team: team._id,
      },
      {
        recipient: member._id,
        actor: owner._id,
        type: "task_commented",
        title: "Read notification",
        message: "This one is already read",
        team: team._id,
        readAt: new Date(),
      },
      {
        recipient: owner._id,
        actor: member._id,
        type: "task_commented",
        title: "Owner unread notification",
        message: "Owner has one unread notification",
        team: team._id,
      },
    ]);

    await Activity.create([
      {
        team: team._id,
        project: project._id,
        task: overdueTask._id,
        actor: owner._id,
        action: "task_created",
        message: "Created a dashboard task",
      },
      {
        team: otherTeam._id,
        project: otherProject._id,
        actor: otherOwner._id,
        action: "project_created",
        message: "Created another team's project",
      },
    ]);

    const response = await get(member, "/api/dashboard");

    expect(response.status).toBe(200);
    const dashboard = response.body.data;
    expect(dashboard.generatedAt).toBeTruthy();
    expect(dashboard.stats).toMatchObject({
      teams: 1,
      projects: 1,
      activeProjects: 1,
      tasks: 4,
      completedTasks: 1,
      openTasks: 3,
      overdueTasks: 1,
      dueSoonTasks: 1,
      assignedToMe: 3,
      myOpenTasks: 2,
      myOverdueTasks: 1,
      myDueSoonTasks: 1,
      unreadNotifications: 1,
    });

    expect(dashboard.taskStatusBreakdown).toEqual([
      { status: "todo", count: 2 },
      { status: "in_progress", count: 1 },
      { status: "in_review", count: 0 },
      { status: "completed", count: 1 },
    ]);
    expect(dashboard.taskPriorityBreakdown).toEqual([
      { priority: "low", count: 1 },
      { priority: "medium", count: 1 },
      { priority: "high", count: 1 },
      { priority: "urgent", count: 1 },
    ]);

    expect(dashboard.upcomingTasks).toHaveLength(2);
    expect(dashboard.upcomingTasks[0].id).toBe(overdueTask.id);
    expect(dashboard.upcomingTasks[0].isOverdue).toBe(true);
    expect(dashboard.upcomingTasks[1].id).toBe(dueSoonTask.id);
    expect(dashboard.upcomingTasks[1].project.name).toBe(project.name);
    expect(dashboard.upcomingTasks[1].team.name).toBe(team.name);

    expect(dashboard.projectProgress).toHaveLength(1);
    expect(dashboard.projectProgress[0]).toMatchObject({
      id: project.id,
      taskCount: 4,
      completedTaskCount: 1,
      progress: 25,
      currentUserRole: "member",
    });
    expect(dashboard.projectProgress[0].team.name).toBe(team.name);

    expect(dashboard.recentActivity).toHaveLength(1);
    expect(dashboard.recentActivity[0].action).toBe("task_created");
    expect(dashboard.recentActivity[0].team.id).toBe(team.id);

    const ownerDashboard = await get(owner, "/api/dashboard");
    expect(ownerDashboard.status).toBe(200);
    expect(ownerDashboard.body.data.stats).toMatchObject({
      tasks: 4,
      assignedToMe: 0,
      myOpenTasks: 0,
      unreadNotifications: 1,
    });
    expect(ownerDashboard.body.data.upcomingTasks).toHaveLength(0);
    expect(
      ownerDashboard.body.data.projectProgress[0].currentUserRole,
    ).toBe("owner");

    const emptyDashboard = await get(outsider, "/api/dashboard");
    expect(emptyDashboard.status).toBe(200);
    expect(emptyDashboard.body.data.stats).toMatchObject({
      teams: 0,
      projects: 0,
      activeProjects: 0,
      tasks: 0,
      completedTasks: 0,
      openTasks: 0,
      overdueTasks: 0,
      dueSoonTasks: 0,
      assignedToMe: 0,
      myOpenTasks: 0,
      myOverdueTasks: 0,
      myDueSoonTasks: 0,
      unreadNotifications: 0,
    });
    expect(emptyDashboard.body.data.upcomingTasks).toHaveLength(0);
    expect(emptyDashboard.body.data.projectProgress).toHaveLength(0);
    expect(emptyDashboard.body.data.recentActivity).toHaveLength(0);
    expect(
      emptyDashboard.body.data.taskStatusBreakdown.every(
        (entry) => entry.count === 0,
      ),
    ).toBe(true);
    expect(
      emptyDashboard.body.data.taskPriorityBreakdown.every(
        (entry) => entry.count === 0,
      ),
    ).toBe(true);
  });

  it("requires authentication", async () => {
    const response = await request(app).get("/api/dashboard");
    expect(response.status).toBe(401);
  });
});
