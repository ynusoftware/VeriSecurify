const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const express = require("express");

process.env.ADMIN_PASSWORD = "test-only-admin-password-123456";
const adminRoute = require("../routes/adminRoute");
const userStore = require("../services/userStore");
const abuseDetector = require("../services/abuseDetector");

let server;
let baseUrl;
let token;

test.before(async () => {
  const app = express();
  app.use(express.json({ limit: "32kb" }));
  app.use("/admin", adminRoute);
  server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (server) await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
});

test("admin APIs reject requests without a valid session", async () => {
  const response = await fetch(baseUrl + "/admin/dashboard");
  assert.equal(response.status, 401);
  assert.equal(response.headers.get("cache-control"), "no-store");
});

test("admin login creates a session and exposes operational APIs", async () => {
  const rejected = await fetch(baseUrl + "/admin/login", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ password: "incorrect" })
  });
  assert.equal(rejected.status, 401);

  const login = await fetch(baseUrl + "/admin/login", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ password: process.env.ADMIN_PASSWORD })
  });
  assert.equal(login.status, 200);
  const loginData = await login.json();
  assert.equal(loginData.ok, true);
  assert.equal(typeof loginData.token, "string");
  token = loginData.token;
});

test("dashboard, health, event filters, and CSV export return expected shapes", async () => {
  const headers = { authorization: `Bearer ${token}` };
  const dashboard = await fetch(baseUrl + "/admin/dashboard", { headers });
  assert.equal(dashboard.status, 200);
  const dashboardData = await dashboard.json();
  assert.equal(typeof dashboardData.stats.totalUsers, "number");
  assert.equal(typeof dashboardData.stats.eventsLast24Hours, "number");
  assert.equal(Array.isArray(dashboardData.stats.hourly), true);
  assert.equal(dashboardData.stats.hourly.length, 24);

  const health = await fetch(baseUrl + "/admin/health", { headers });
  assert.equal(health.status, 200);
  assert.equal((await health.json()).status, "operational");

  const events = await fetch(baseUrl + "/admin/events?severity=warning&page=1&limit=5", { headers });
  assert.equal(events.status, 200);
  const eventData = await events.json();
  assert.equal(Array.isArray(eventData.events), true);
  assert.ok(eventData.events.length <= 5);

  const exported = await fetch(baseUrl + "/admin/events/export", { headers });
  assert.equal(exported.status, 200);
  assert.match(exported.headers.get("content-type"), /text\/csv/);
  assert.match(await exported.text(), /"id","timestamp","type","severity","source","message"/);

  const users = await fetch(baseUrl + "/admin/users?status=verified&limit=5", { headers });
  assert.equal(users.status, 200);
  assert.equal(Array.isArray((await users.json()).users), true);
});


test("admins can review risk, quarantine, restore, and remove an account", async () => {
  const ip = "203.0.113.77";
  const user = userStore.registerUser("abuse-test@example.invalid", "Abuse Test", "", "email", abuseDetector.ipHash(ip));
  for (let index = 0; index < 10; index++) { abuseDetector.recordSignal({ ip, type:"registration_attempt" }); abuseDetector.recordSignal({ ip, type:"registration", accountId:`synthetic-${index}` }); }
  const signalFile = path.join(__dirname, "..", "data", "abuse-signals.json");
  assert.equal(fs.readFileSync(signalFile, "utf8").includes(ip), false, "raw IP must not be stored in abuse signals");
  const headers = { authorization:`Bearer ${token}`, "content-type":"application/json" };

  const listing = await fetch(baseUrl + "/admin/users?risk=high", { headers });
  assert.equal(listing.status, 200);
  const listed = (await listing.json()).users.find(item => item.id === user.id);
  assert.ok(listed);
  assert.equal(listed.riskLevel, "high");
  assert.ok(listed.riskScore >= 60);

  const marked = await fetch(baseUrl + `/admin/users/${user.id}/mark-malicious`, {
    method:"POST", headers, body:JSON.stringify({ reason:"Automated abuse test" })
  });
  assert.equal(marked.status, 200);
  assert.equal((await marked.json()).user.malicious, true);
  assert.equal(userStore.verifyUserByToken(user.verificationToken), null);

  const cleared = await fetch(baseUrl + `/admin/users/${user.id}/clear-malicious`, { method:"POST", headers, body:"{}" });
  assert.equal(cleared.status, 200);
  assert.equal((await cleared.json()).user.malicious, false);

  const removed = await fetch(baseUrl + `/admin/users/${user.id}`, { method:"DELETE", headers });
  assert.equal(removed.status, 200);
  assert.equal(userStore.loadUsers()[user.id], undefined);
});

test("logout invalidates the admin session", async () => {
  const response = await fetch(baseUrl + "/admin/logout", {
    method: "POST", headers: { authorization: `Bearer ${token}` }
  });
  assert.equal(response.status, 200);
  const afterLogout = await fetch(baseUrl + "/admin/dashboard", {
    headers: { authorization: `Bearer ${token}` }
  });
  assert.equal(afterLogout.status, 401);
});
