const express = require("express");
const crypto = require("crypto");
const userStore = require("../services/userStore");
const eventStore = require("../services/eventStore");
const fs = require("fs");
const path = require("path");

const router = express.Router();
const sessions = new Map();
const loginAttempts = new Map();
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 5;
const SESSION_TTL_MS = 30 * 60 * 1000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

const authenticate = (req, res, next) => {
  const header = req.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const session = sessions.get(token);
  if (!session || session.expiresAt <= Date.now()) {
    if (token) sessions.delete(token);
    return res.status(401).json({ ok: false, error: "Admin session expired or invalid" });
  }
  session.expiresAt = Date.now() + SESSION_TTL_MS;
  next();
};

router.post("/login", (req, res) => {
  const ip = req.ip || "unknown";
  const now = Date.now();
  const attempts = (loginAttempts.get(ip) || []).filter(time => now - time < LOGIN_WINDOW_MS);
  if (attempts.length >= MAX_LOGIN_ATTEMPTS) {
    loginAttempts.set(ip, attempts);
    return res.status(429).json({ ok:false, error:"Too many sign-in attempts. Try again in 15 minutes." });
  }
  if (!ADMIN_PASSWORD || ADMIN_PASSWORD.length < 16) {
    return res.status(503).json({ ok: false, error: "Admin login is not configured. Set ADMIN_PASSWORD to a value of at least 16 characters." });
  }
  const password = typeof req.body.password === "string" ? req.body.password : "";
  const expected = Buffer.from(ADMIN_PASSWORD);
  const supplied = Buffer.from(password);
  if (expected.length !== supplied.length || !crypto.timingSafeEqual(expected, supplied)) {
    attempts.push(now);
    loginAttempts.set(ip, attempts);
    return res.status(401).json({ ok: false, error: "Invalid password" });
  }
  loginAttempts.delete(ip);
  const token = crypto.randomBytes(32).toString("hex");
  sessions.set(token, { expiresAt: Date.now() + SESSION_TTL_MS });
  res.json({ ok: true, token, expiresIn: SESSION_TTL_MS / 1000 });
});

router.post("/logout", authenticate, (req, res) => {
  sessions.delete(req.get("authorization").slice(7));
  res.json({ ok: true });
});

router.get("/dashboard", authenticate, (req, res) => {
  try {
    const users = userStore.loadUsers();
    const logFile = path.join(__dirname, "..", "ip-log.txt");
    let ipLog = [];
    if (fs.existsSync(logFile)) {
      ipLog = fs.readFileSync(logFile, "utf-8").split("\n").filter(Boolean).map(line => {
        const separator = line.lastIndexOf("|");
        return { ip: line.slice(0, separator), timestamp: line.slice(separator + 1) };
      });
    }
    const events = eventStore.listEvents(1000);
    const userValues = Object.values(users);
    res.json({ ok: true, stats: {
      totalUsers: userValues.length,
      verifiedUsers: userValues.filter(user => user.verified).length,
      pendingUsers: userValues.filter(user => !user.verified).length,
      totalRequests: events.length + ipLog.length,
      securityEvents: events.filter(event => event.severity === "warning" || event.severity === "high").length,
      uniqueIps: new Set(ipLog.map(entry => entry.ip)).size,
      users: userValues.map(user => ({ id: user.id, email: user.email, name: user.name, verified: user.verified, createdAt: user.createdAt, source: user.source })),
      recentLogins: ipLog.slice(-8).reverse(),
      recentEvents: events.slice(0, 8)
    }});
  } catch {
    res.status(500).json({ ok: false, error: "Unable to load dashboard data" });
  }
});

router.get("/events", authenticate, (req, res) => res.json({ ok: true, events: eventStore.listEvents(200) }));

router.get("/users", authenticate, (req, res) => {
  const users = userStore.loadUsers();
  res.json({ ok: true, users: Object.values(users).map(user => ({
    id: user.id, email: user.email, name: user.name, verified: user.verified,
    source: user.source, createdAt: user.createdAt
  })) });
});

module.exports = router;
