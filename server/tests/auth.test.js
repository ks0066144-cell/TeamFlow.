import { describe, expect, it } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";

import app from "../app.js";
import env from "../config/env.js";
import User from "../models/User.js";

const validPassword = "Password123";
let emailSequence = 0;

const buildUser = (overrides = {}) => ({
  name: "Test User",
  email: `authuser${++emailSequence}@example.com`,
  password: validPassword,
  ...overrides,
});

const registerUser = (agent, overrides = {}) =>
  agent.post("/api/auth/register").send(buildUser(overrides));

const getSetCookies = (res) => {
  const header = res.headers["set-cookie"];
  return header ? (Array.isArray(header) ? header : [header]) : [];
};

const getCookiePair = (res) => {
  const raw = getSetCookies(res)[0];

  if (!raw) {
    throw new Error("Expected a Set-Cookie header");
  }

  return raw.split(";")[0];
};

const getCookieValue = (res) => getCookiePair(res).split("=").slice(1).join("=");

describe("POST /api/auth/register", () => {
  it("creates an account and sets a secure HTTP-only cookie", async () => {
    const payload = buildUser({ email: "  NewUser@Example.COM  " });
    const res = await request(app).post("/api/auth/register").send(payload);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe(
      payload.email.trim().toLowerCase(),
    );
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.body.data.user.tokenVersion).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toContain("eyJ");

    const cookies = getSetCookies(res);
    expect(cookies).toHaveLength(1);
    expect(cookies[0]).toMatch(/HttpOnly/i);
    expect(cookies[0]).toMatch(/SameSite=Lax/i);
    expect(cookies[0]).toMatch(/Path=\//);
    expect(cookies[0]).toMatch(/Max-Age=\d+/);

    const stored = await User.findOne({ email: payload.email.trim().toLowerCase() }).select(
      "+passwordHash +tokenVersion",
    );
    expect(stored.passwordHash).toMatch(/^\$2[aby]\$/);
    expect(stored.passwordHash).not.toBe(validPassword);
    expect(stored.tokenVersion).toBe(0);
  });

  it("rejects invalid registration input with field errors", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "A",
      email: "not-an-email",
      password: "short",
    });

    expect(res.status).toBe(422);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toBe("Validation failed");

    const fields = res.body.errors.map((error) => error.field);
    expect(fields).toContain("name");
    expect(fields).toContain("email");
    expect(fields).toContain("password");
  });

  it("rejects weak passwords without a number", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send(buildUser({ password: "passwordonly" }));

    expect(res.status).toBe(422);
    expect(
      res.body.errors.some(
        (error) =>
          error.field === "password" && /letter and one number/i.test(error.message),
      ),
    ).toBe(true);
  });

  it("rejects duplicate emails case-insensitively", async () => {
    const user = buildUser({ email: "duplicate@example.com" });

    await request(app).post("/api/auth/register").send(user).expect(201);

    const res = await request(app)
      .post("/api/auth/register")
      .send({ ...user, email: "DUPLICATE@example.com" });

    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/already exists/i);
  });
});

describe("POST /api/auth/login", () => {
  it("logs in with the correct password and records last login", async () => {
    const user = buildUser();
    await request(app).post("/api/auth/register").send(user).expect(201);

    const res = await request(app)
      .post("/api/auth/login")
      .send({
        email: user.email.toUpperCase(),
        password: user.password,
      });

    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe(user.email.toLowerCase());
    expect(res.body.data.user.lastLoginAt).toBeTruthy();
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(getSetCookies(res)[0]).toMatch(/HttpOnly/i);
  });

  it("uses one generic message for wrong passwords and unknown emails", async () => {
    const user = buildUser();
    await request(app).post("/api/auth/register").send(user).expect(201);

    const wrongPassword = await request(app)
      .post("/api/auth/login")
      .send({ email: user.email, password: "WrongPassword123" });

    const unknownEmail = await request(app)
      .post("/api/auth/login")
      .send({ email: "missing@example.com", password: validPassword });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.message).toBe("Invalid email or password");
    expect(unknownEmail.body.message).toBe("Invalid email or password");
  });

  it("validates login input", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "bad", password: "" });

    expect(res.status).toBe(422);
    const fields = res.body.errors.map((error) => error.field);
    expect(fields).toContain("email");
    expect(fields).toContain("password");
  });
});

describe("Authentication middleware", () => {
  it("allows access with the cookie and with a Bearer token", async () => {
    const agent = request.agent(app);
    const registered = await registerUser(agent);

    const cookieResponse = await agent.get("/api/auth/me");
    expect(cookieResponse.status).toBe(200);

    const bearerResponse = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${getCookieValue(registered)}`);
    expect(bearerResponse.status).toBe(200);
    expect(bearerResponse.body.data.user.id).toBe(
      registered.body.data.user.id,
    );
  });

  it("rejects missing, malformed, and expired tokens", async () => {
    const missing = await request(app).get("/api/auth/me");
    expect(missing.status).toBe(401);

    const malformed = await request(app)
      .get("/api/auth/me")
      .set("Cookie", `${env.cookieName}=not-a-jwt`);
    expect(malformed.status).toBe(401);

    const expiredToken = jwt.sign(
      { sub: "507f1f77bcf86cd799439011", ver: 0 },
      env.jwtSecret,
      {
        expiresIn: -10,
        issuer: "teamflow-api",
        audience: "teamflow-client",
      },
    );

    const expired = await request(app)
      .get("/api/auth/me")
      .set("Cookie", `${env.cookieName}=${expiredToken}`);
    expect(expired.status).toBe(401);
    expect(expired.body.message).toMatch(/expired/i);
  });

  it("rejects a token whose session version is outdated", async () => {
    const user = buildUser();
    const registered = await request(app)
      .post("/api/auth/register")
      .send(user)
      .expect(201);

    await User.updateOne(
      { _id: registered.body.data.user.id },
      { $set: { tokenVersion: 1 } },
    );

    const res = await request(app)
      .get("/api/auth/me")
      .set("Cookie", `${env.cookieName}=${getCookieValue(registered)}`);

    expect(res.status).toBe(401);
    expect(res.body.message).toMatch(/no longer valid/i);
  });
});

describe("POST /api/auth/logout", () => {
  it("clears the authentication cookie", async () => {
    const agent = request.agent(app);
    await registerUser(agent);
    await agent.get("/api/auth/me").expect(200);

    const res = await agent.post("/api/auth/logout");

    expect(res.status).toBe(200);
    expect(getSetCookies(res)[0]).toMatch(/Expires=Thu, 01 Jan 1970/);

    const afterLogout = await agent.get("/api/auth/me");
    expect(afterLogout.status).toBe(401);
  });
});

describe("User profile APIs", () => {
  it("updates profile fields but never email or credentials", async () => {
    const agent = request.agent(app);
    const registered = await registerUser(agent);
    const originalEmail = registered.body.data.user.email;

    const res = await agent.patch("/api/users/me").send({
      name: "Updated Name",
      bio: "Backend developer",
      avatarColor: "#22c55e",
      email: "attacker@example.com",
      notificationPreferences: {
        taskAssigned: false,
        comments: false,
      },
    });

    expect(res.status).toBe(200);
    expect(res.body.data.user.name).toBe("Updated Name");
    expect(res.body.data.user.bio).toBe("Backend developer");
    expect(res.body.data.user.email).toBe(originalEmail);
    expect(res.body.data.user.notificationPreferences.taskAssigned).toBe(false);
    expect(res.body.data.user.notificationPreferences.comments).toBe(false);
    expect(res.body.data.user.notificationPreferences.teamUpdates).toBe(true);
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.body.data.user.tokenVersion).toBeUndefined();
  });

  it("validates profile input and requires authentication", async () => {
    const agent = request.agent(app);
    await registerUser(agent);

    const invalid = await agent.patch("/api/users/me").send({
      name: "A",
      avatarColor: "green",
      notificationPreferences: { comments: "yes" },
    });

    expect(invalid.status).toBe(422);
    const fields = invalid.body.errors.map((error) => error.field);
    expect(fields).toContain("name");
    expect(fields).toContain("avatarColor");
    expect(fields).toContain("notificationPreferences.comments");

    const unauthorised = await request(app)
      .patch("/api/users/me")
      .send({ name: "No Auth" });
    expect(unauthorised.status).toBe(401);
  });

  it("changes the password, rotates the session, and rejects old credentials", async () => {
    const agent = request.agent(app);
    const user = buildUser();
    const registered = await registerUser(agent, user);
    const oldCookie = getCookiePair(registered);
    const userId = registered.body.data.user.id;

    const wrongCurrent = await agent
      .patch("/api/users/me/password")
      .send({ currentPassword: "WrongPass123", newPassword: "NewPassword456" });
    expect(wrongCurrent.status).toBe(400);

    const weakNew = await agent
      .patch("/api/users/me/password")
      .send({ currentPassword: validPassword, newPassword: "short" });
    expect(weakNew.status).toBe(422);

    const unchanged = await agent
      .patch("/api/users/me/password")
      .send({ currentPassword: validPassword, newPassword: validPassword });
    expect(unchanged.status).toBe(400);

    const success = await agent
      .patch("/api/users/me/password")
      .send({ currentPassword: validPassword, newPassword: "NewPassword456" });

    expect(success.status).toBe(200);
    expect(success.body.message).toMatch(/other sessions/i);
    expect(getCookiePair(success)).not.toBe(oldCookie);

    const currentSession = await agent.get("/api/auth/me");
    expect(currentSession.status).toBe(200);

    const oldSession = await request(app)
      .get("/api/auth/me")
      .set("Cookie", oldCookie);
    expect(oldSession.status).toBe(401);

    const oldLogin = await request(app)
      .post("/api/auth/login")
      .send({ email: user.email, password: validPassword });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app)
      .post("/api/auth/login")
      .send({ email: user.email, password: "NewPassword456" });
    expect(newLogin.status).toBe(200);

    const stored = await User.findById(userId).select("+tokenVersion");
    expect(stored.tokenVersion).toBe(1);
  });
});
