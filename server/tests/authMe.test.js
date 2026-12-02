const { test } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const authRoutes = require("../routes/authRoutes");

test("GET /auth/me authenticates and exposes only the current user's id and name", async () => {
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "local-test-secret-not-a-production-credential";
  const originalFind = User.findById;
  let calls = 0;
  let mode = "found";
  User.findById = (id) => {
    calls++;
    assert.equal(id, "user-a");
    return { select: async (fields) => {
      assert.equal(fields, "name");
      if (mode === "error") throw new Error("private database details");
      return mode === "missing" ? null : { _id: id, name: "Alex Test", password: "must-not-leak", email: "private@example.test" };
    } };
  };
  const app = express();
  app.use("/auth", authRoutes);
  const server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  const url = `http://127.0.0.1:${server.address().port}/auth/me`;
  try {
    for (const token of [null, "invalid", jwt.sign({ userId: "user-a" }, process.env.JWT_SECRET, { expiresIn: -1 })]) {
      const response = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      assert.equal(response.status, 401);
      assert.equal((await response.json()).user, undefined);
    }
    assert.equal(calls, 0);
    const headers = { Authorization: `Bearer ${jwt.sign({ userId: "user-a" }, process.env.JWT_SECRET)}` };
    const response = await fetch(url, { headers });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { user: { id: "user-a", name: "Alex Test" } });
    mode = "missing";
    assert.equal((await fetch(url, { headers })).status, 401);
    mode = "error";
    const failure = await fetch(url, { headers });
    assert.equal(failure.status, 500);
    assert.deepEqual(await failure.json(), { message: "Unable to load account" });
  } finally {
    await new Promise(resolve => server.close(resolve));
    User.findById = originalFind;
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  }
});
