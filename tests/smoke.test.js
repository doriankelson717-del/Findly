// Smoke tests: verify the server boots and key routes respond correctly.
// Uses Node's built-in test runner and fetch (no extra test dependencies).
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");

const app = require("../src/app");
const db = require("../src/db");

let server;
let baseUrl;

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.on("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await db.destroy();
});

test("health endpoint responds ok", async () => {
  const response = await fetch(`${baseUrl}/health`);
  const data = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(data, { status: "ok" });
});

test("home page serves HTML with shared assets", async () => {
  const response = await fetch(`${baseUrl}/`);
  const body = await response.text();

  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /text\/html/);
  assert.match(body, /Findly/);
  assert.match(body, /assets\/style\.css/);
  assert.match(body, /assets\/app\.js/);
});

test("frontend pages are served", async () => {
  const pages = [
    "/login.html",
    "/register.html",
    "/lost-items.html",
    "/found-items.html",
    "/item-detail.html",
    "/report-item.html",
    "/my-items.html",
    "/claims.html",
    "/admin.html",
  ];

  for (const page of pages) {
    const response = await fetch(`${baseUrl}${page}`);
    assert.equal(response.status, 200, page);
    assert.match(response.headers.get("content-type"), /text\/html/, page);
  }
});

test("favicon paths serve the SVG favicon", async () => {
  for (const path of ["/favicon.svg", "/favicon.ico"]) {
    const response = await fetch(`${baseUrl}${path}`);
    const body = await response.text();

    assert.equal(response.status, 200, path);
    assert.match(response.headers.get("content-type"), /image\/svg/, path);
    assert.match(body, /<svg/, path);
  }
});

test("categories endpoint returns seeded categories", async () => {
  const response = await fetch(`${baseUrl}/api/categories`);
  const data = await response.json();

  assert.equal(response.status, 200);
  assert.ok(Array.isArray(data.categories));
  assert.equal(data.categories.length, 7);
  assert.equal(data.categories[0].name, "Electronics");
});

test("auth validation rejects empty submissions", async () => {
  const registerResponse = await fetch(`${baseUrl}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  const registerData = await registerResponse.json();

  assert.equal(registerResponse.status, 400);
  assert.equal(
    registerData.error,
    "Name, email and password are required"
  );

  const loginResponse = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  const loginData = await loginResponse.json();

  assert.equal(loginResponse.status, 400);
  assert.equal(loginData.error, "Email and password are required");
});

test("protected endpoints require authentication", async () => {
  const mineResponse = await fetch(`${baseUrl}/api/lost-items/mine`);
  const mineData = await mineResponse.json();

  assert.equal(mineResponse.status, 401);
  assert.equal(mineData.error, "Authentication required");

  const reportsResponse = await fetch(`${baseUrl}/api/reports`);
  const reportsData = await reportsResponse.json();

  assert.equal(reportsResponse.status, 401);
  assert.equal(reportsData.error, "Authentication required");
});

test("lost items filter validates category before querying", async () => {
  const response = await fetch(`${baseUrl}/api/lost-items?category_id=abc`);
  const data = await response.json();

  assert.equal(response.status, 400);
  assert.equal(data.error, "Invalid category_id");
});
