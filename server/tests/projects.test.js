import { describe, expect, it } from "vitest";
import request from "supertest";

import app from "../app.js";
import {
  Activity,
  Comment,
  Notification,
  Project,
  Task,
  User,
} from "../models/index.js";
import { signAuthToken } from "../utils/tokens.js";

const passwordHash = await User.hashPassword("Password123");
let userSequence = 0;
let teamSequence = 0;
let projectSequence = 0;

const futureDate = (daysFromNow) =>
  new Date(Date.now() + daysFromNow * 86_400_000).toISOString();

const createUser = (label = "Test User") =>
  User.create({
    name: `${label} ${++userSequence}`,
    email: `projectuser${userSequence}@example.com`,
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
    name: `Project Team ${++teamSequence}`,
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

const buildProjectPayload = (teamId, overrides = {}) => ({
  team: teamId,
  name: `Project ${++projectSequence}`,
  description: "A project used by the API tests",
  startDate: futureDate(1),
  deadline: futureDate(30),
  ...overrides,
});

const createProject = async (actor, teamId, overrides = {}) => {
  const response = await post(
    actor,
    "/api/projects",
    buildProjectPayload(teamId, overrides),
  );

  expect(response.status).toBe(201);
  return response.body.data.project;
};

describe("Project creation and listing", () => {
  it("creates a project owned by the team and creator", async () => {
    const owner = await createUser("Owner");
    const team = await createTeam(owner, { name: "Design Team" });

    const response = await post(
      owner,
      "/api/projects",
      buildProjectPayload(team.id, {
        name: "Website Redesign",
        description: "Redesign the public website",
      }),
    );

    expect(response.status).toBe(201);
    const project = response.body.data.project;
    expect(project.name).toBe("Website Redesign");
    expect(project.status).toBe("planning");
    expect(project.team.id).toBe(team.id);
    expect(project.team.name).toBe("Design Team");
    expect(project.createdBy.id).toBe(owner.id);
    expect(project.createdBy.email).toBe(owner.email);
    expect(project.currentUserRole).toBe("owner");
    expect(project.taskCount).toBe(0);
    expect(project.completedTaskCount).toBe(0);
    expect(project.completedAt).toBeNull();
    expect(project.isOverdue).toBe(false);
  });

  it("scopes projects to the user's teams and supports search, filters, and pagination", async () => {
    const owner = await createUser("Owner");
    const outsider = await createUser("Outsider");
    const firstTeam = await createTeam(owner, { name: "First Team" });
    const secondTeam = await createTeam(owner, { name: "Second Team" });

    await createProject(owner, firstTeam.id, {
      name: "Alpha Website",
      status: "active",
    });
    await createProject(owner, firstTeam.id, {
      name: "Beta Mobile App",
      status: "planning",
    });
    await createProject(owner, secondTeam.id, {
      name: "Gamma Marketing",
      status: "active",
    });

    const all = await get(owner, "/api/projects");
    expect(all.status).toBe(200);
    expect(all.body.data.projects).toHaveLength(3);
    expect(all.body.pagination).toMatchObject({
      page: 1,
      limit: 20,
      total: 3,
      pages: 1,
    });
    expect(
      all.body.data.projects.every(
        (project) => project.currentUserRole === "owner",
      ),
    ).toBe(true);

    const search = await get(owner, "/api/projects?q=Alpha");
    expect(search.body.data.projects).toHaveLength(1);
    expect(search.body.data.projects[0].name).toBe("Alpha Website");

    const active = await get(owner, "/api/projects?status=active");
    expect(active.body.data.projects).toHaveLength(2);

    const byTeam = await get(
      owner,
      `/api/projects?team=${firstTeam.id}`,
    );
    expect(byTeam.body.data.projects).toHaveLength(2);
    expect(
      byTeam.body.data.projects.every(
        (project) => project.team.id === firstTeam.id,
      ),
    ).toBe(true);

    const firstPage = await get(owner, "/api/projects?page=1&limit=2");
    expect(firstPage.body.data.projects).toHaveLength(2);
    expect(firstPage.body.pagination).toMatchObject({
      page: 1,
      limit: 2,
      total: 3,
      pages: 2,
    });

    const secondPage = await get(owner, "/api/projects?page=2&limit=2");
    expect(secondPage.body.data.projects).toHaveLength(1);

    const outsiderList = await get(outsider, "/api/projects");
    expect(outsiderList.status).toBe(200);
    expect(outsiderList.body.data.projects).toHaveLength(0);

    const outsiderTeamFilter = await get(
      outsider,
      `/api/projects?team=${firstTeam.id}`,
    );
    expect(outsiderTeamFilter.status).toBe(404);
  });

  it("returns project details with task progress to team members only", async () => {
    const owner = await createUser("Owner");
    const member = await createUser("Member");
    const outsider = await createUser("Outsider");
    const team = await createTeam(owner);

    await addMember(owner, team.id, member.email);
    const project = await createProject(owner, team.id);

    await Task.create({
      title: "Completed task",
      project: project.id,
      team: team.id,
      createdBy: owner.id,
      assignee: member.id,
      status: "completed",
    });
    await Task.create({
      title: "Open task",
      project: project.id,
      team: team.id,
      createdBy: owner.id,
      assignee: member.id,
    });

    const response = await get(member, `/api/projects/${project.id}`);
    expect(response.status).toBe(200);
    expect(response.body.data.project.currentUserRole).toBe("member");
    expect(response.body.data.project.team.name).toBe(team.name);
    expect(response.body.data.project.createdBy.id).toBe(owner.id);
    expect(response.body.data.project.taskCount).toBe(2);
    expect(response.body.data.project.completedTaskCount).toBe(1);

    const outsiderView = await get(
      outsider,
      `/api/projects/${project.id}`,
    );
    expect(outsiderView.status).toBe(404);
  });
});

describe("Project permissions and updates", () => {
  it("allows owners and managers to create and update projects", async () => {
    const owner = await createUser("Owner");
    const manager = await createUser("Manager");
    const member = await createUser("Member");
    const outsider = await createUser("Outsider");
    const team = await createTeam(owner);

    await addMember(owner, team.id, manager.email, "manager");
    await addMember(owner, team.id, member.email);

    const memberCreate = await post(
      member,
      "/api/projects",
      buildProjectPayload(team.id),
    );
    expect(memberCreate.status).toBe(403);

    const outsiderCreate = await post(
      outsider,
      "/api/projects",
      buildProjectPayload(team.id),
    );
    expect(outsiderCreate.status).toBe(404);

    const managerCreated = await post(
      manager,
      "/api/projects",
      buildProjectPayload(team.id, { name: "Manager Project" }),
    );
    expect(managerCreated.status).toBe(201);
    expect(managerCreated.body.data.project.currentUserRole).toBe("manager");
    const project = managerCreated.body.data.project;

    const managerUpdate = await patch(
      manager,
      `/api/projects/${project.id}`,
      { name: "Updated by manager", status: "active" },
    );
    expect(managerUpdate.status).toBe(200);
    expect(managerUpdate.body.data.project.name).toBe("Updated by manager");
    expect(managerUpdate.body.data.project.status).toBe("active");

    const memberUpdate = await patch(
      member,
      `/api/projects/${project.id}`,
      { name: "Updated by member" },
    );
    expect(memberUpdate.status).toBe(403);

    const outsiderUpdate = await patch(
      outsider,
      `/api/projects/${project.id}`,
      { name: "Updated by outsider" },
    );
    expect(outsiderUpdate.status).toBe(404);
  });

  it("tracks completed status and validates dates and fields", async () => {
    const owner = await createUser("Owner");
    const team = await createTeam(owner);
    const project = await createProject(owner, team.id);

    const completed = await patch(
      owner,
      `/api/projects/${project.id}`,
      { status: "completed" },
    );
    expect(completed.status).toBe(200);
    expect(completed.body.data.project.status).toBe("completed");
    expect(completed.body.data.project.completedAt).toBeTruthy();

    const reopened = await patch(
      owner,
      `/api/projects/${project.id}`,
      { status: "active" },
    );
    expect(reopened.status).toBe(200);
    expect(reopened.body.data.project.completedAt).toBeNull();

    const invalidDates = await patch(
      owner,
      `/api/projects/${project.id}`,
      {
        startDate: futureDate(20),
        deadline: futureDate(10),
      },
    );
    expect(invalidDates.status).toBe(422);
    expect(
      invalidDates.body.errors.some((error) => error.field === "deadline"),
    ).toBe(true);

    const missingDeadline = await post(owner, "/api/projects", {
      team: team.id,
      name: "Missing deadline",
    });
    expect(missingDeadline.status).toBe(422);

    const invalidDeadline = await post(owner, "/api/projects", {
      team: team.id,
      name: "Invalid deadline",
      deadline: "not-a-date",
    });
    expect(invalidDeadline.status).toBe(422);

    const invalidStatus = await post(
      owner,
      "/api/projects",
      buildProjectPayload(team.id, { status: "unknown" }),
    );
    expect(invalidStatus.status).toBe(422);

    const invalidTeam = await post(
      owner,
      "/api/projects",
      buildProjectPayload("not-an-id"),
    );
    expect(invalidTeam.status).toBe(422);

    const invalidProjectId = await get(
      owner,
      "/api/projects/not-an-id",
    );
    expect(invalidProjectId.status).toBe(422);
  });
});

describe("Project deletion", () => {
  it("lets managers delete a project and cascades its children", async () => {
    const owner = await createUser("Owner");
    const manager = await createUser("Manager");
    const member = await createUser("Member");
    const outsider = await createUser("Outsider");
    const team = await createTeam(owner);

    await addMember(owner, team.id, manager.email, "manager");
    await addMember(owner, team.id, member.email);

    const project = await createProject(owner, team.id);
    const otherProject = await createProject(owner, team.id, {
      name: "Project That Stays",
    });

    const task = await Task.create({
      title: "Task to delete",
      project: project.id,
      team: team.id,
      createdBy: owner.id,
      assignee: member.id,
    });
    const otherTask = await Task.create({
      title: "Task that stays",
      project: otherProject.id,
      team: team.id,
      createdBy: owner.id,
    });
    const comment = await Comment.create({
      task: task.id,
      author: member.id,
      body: "This comment should be deleted",
    });
    const notification = await Notification.create({
      recipient: member.id,
      actor: owner.id,
      type: "project_updated",
      title: "Project updated",
      message: "The project was updated",
      team: team.id,
      project: project.id,
    });
    const activity = await Activity.create({
      team: team.id,
      project: project.id,
      task: task.id,
      actor: owner.id,
      action: "task_created",
      message: "A task was created",
    });

    const memberDelete = await remove(
      member,
      `/api/projects/${otherProject.id}`,
    );
    expect(memberDelete.status).toBe(403);

    const outsiderDelete = await remove(
      outsider,
      `/api/projects/${otherProject.id}`,
    );
    expect(outsiderDelete.status).toBe(404);

    const response = await remove(manager, `/api/projects/${project.id}`);
    expect(response.status).toBe(200);
    expect(response.body.data.deleted).toMatchObject({
      project: 1,
      tasks: 1,
      comments: 1,
      notifications: 1,
      activities: 2,
    });

    expect(await Project.findById(project.id)).toBeNull();
    expect(await Task.findById(task.id)).toBeNull();
    expect(await Comment.findById(comment.id)).toBeNull();
    expect(await Notification.findById(notification.id)).toBeNull();
    expect(await Activity.findById(activity.id)).toBeNull();

    expect(await Project.findById(otherProject.id)).not.toBeNull();
    expect(await Task.findById(otherTask.id)).not.toBeNull();
  });
});
