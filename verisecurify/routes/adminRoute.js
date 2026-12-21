const express = require("express");
const crypto = require("crypto");
const userStore = require("../services/userStore");
const eventStore = require("../services/eventStore");
const abuseDetector = require("../services/abuseDetector");
const router = express.Router();

const sessions = new Map();
const loginAttempts = new Map();
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 5;
const SESSION_TTL_MS = 30 * 60 * 1000;
const MAX_SESSIONS = 500;
const MAX_TRACKED_IPS = 5000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

const audit = (type, severity, message, source = "admin-console", metadata = {}) => {
  try { eventStore.recordEvent({ type, severity, message, source, metadata }); } catch {}
};
const cleanMaps = () => {
  const now = Date.now();
  for (const [token, session] of sessions) if (session.expiresAt <= now) sessions.delete(token);
  for (const [ip, times] of loginAttempts) {
    const fresh = times.filter(time => now - time < LOGIN_WINDOW_MS);
    if (fresh.length) loginAttempts.set(ip, fresh);
    else loginAttempts.delete(ip);
  }
};
const noStore = (req, res, next) => {
  res.set("Cache-Control", "no-store");
  res.set("Pragma", "no-cache");
  next();
};
router.use(noStore);

const authenticate = (req, res, next) => {
  cleanMaps();
  const header = req.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const session = sessions.get(token);
  if (!session || session.expiresAt <= Date.now()) {
    if (token) sessions.delete(token);
    return res.status(401).json({ ok: false, error: "Admin session expired or invalid" });
  }
  session.expiresAt = Date.now() + SESSION_TTL_MS;
  session.lastSeenAt = Date.now();
  req.adminSession = session;
  next();
};
const boundedInt = (value, fallback, min, max) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? Math.max(min, Math.min(max, parsed)) : fallback;
};
const safeText = value => String(value || "").trim().slice(0, 120);
const escapeCsv = value => {
  let text = String(value ?? "");
  if (/^[\s]*[=+@\-]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""').replace(/[\r\n]/g, " ") + '"';
};
const publicUser = user => ({
  id: user.id, email: user.email, name: user.name, verified: Boolean(user.verified),
  source: user.source || "unknown", createdAt: user.createdAt || null, updatedAt: user.updatedAt || null,
  malicious: Boolean(user.malicious), maliciousAt: user.maliciousAt || null, maliciousReason: user.maliciousReason || null
});

router.post("/login", (req, res) => {
  cleanMaps();
  const ip = req.ip || "unknown";
  const now = Date.now();
  const attempts = loginAttempts.get(ip) || [];
  if (attempts.length >= MAX_LOGIN_ATTEMPTS) {
    audit("security.rate_limited", "warning", "Admin sign-in temporarily rate limited.");
    return res.status(429).json({ ok: false, error: "Too many sign-in attempts. Try again in 15 minutes." });
  }
  if (!ADMIN_PASSWORD || ADMIN_PASSWORD.length < 16) {
    return res.status(503).json({ ok: false, error: "Admin login is not configured. Set ADMIN_PASSWORD to a value of at least 16 characters." });
  }
  const password = typeof req.body.password === "string" ? req.body.password : "";
  const expected = Buffer.from(ADMIN_PASSWORD);
  const supplied = Buffer.from(password);
  const matches = expected.length === supplied.length && crypto.timingSafeEqual(expected, supplied);
  if (!matches) {
    attempts.push(now);
    if (loginAttempts.size >= MAX_TRACKED_IPS && !loginAttempts.has(ip)) loginAttempts.delete(loginAttempts.keys().next().value);
    loginAttempts.set(ip, attempts);
    audit("security.admin_login_failed", "warning", "An admin sign-in attempt failed.");
    return res.status(401).json({ ok: false, error: "Invalid password" });
  }
  loginAttempts.delete(ip);
  if (sessions.size >= MAX_SESSIONS) {
    const oldest = sessions.keys().next().value;
    if (oldest) sessions.delete(oldest);
  }
  const token = crypto.randomBytes(32).toString("hex");
  sessions.set(token, { createdAt: now, lastSeenAt: now, expiresAt: now + SESSION_TTL_MS });
  audit("security.admin_login", "info", "An administrator signed in.");
  res.json({ ok: true, token, expiresIn: SESSION_TTL_MS / 1000 });
});

router.post("/logout", authenticate, (req, res) => {
  const token = req.get("authorization").slice(7);
  sessions.delete(token);
  audit("security.admin_logout", "info", "An administrator signed out.");
  res.json({ ok: true });
});

router.get("/dashboard", authenticate, (req, res) => {
  try {
    const users = Object.values(userStore.loadUsers());
    const assessments = users.map(user => abuseDetector.assessAccount(user));
    const events = eventStore.listEvents(5000);
    const since = Date.now() - 24 * 60 * 60 * 1000;
    const last24h = events.filter(event => Date.parse(event.timestamp) >= since);
    const verified = users.filter(user => user.verified && !user.malicious).length;
    const bySeverity = { info: 0, warning: 0, high: 0 };
    for (const event of last24h) if (bySeverity[event.severity] !== undefined) bySeverity[event.severity]++;
    const hourly = Array.from({ length: 24 }, (_, index) => {
      const hourStart = Date.now() - (23 - index) * 60 * 60 * 1000;
      const hourEnd = hourStart + 60 * 60 * 1000;
      return { hour: new Date(hourStart).toISOString(), count: last24h.filter(event => {
        const time = Date.parse(event.timestamp);
        return time >= hourStart && time < hourEnd;
      }).length };
    });
    res.json({ ok: true, stats: {
      totalUsers: users.length, verifiedUsers: verified, pendingUsers: users.filter(user => !user.verified && !user.malicious).length,
      maliciousUsers: users.filter(user => user.malicious).length,
      highRiskUsers: assessments.filter(item => item.level === "high").length,
      totalEvents: events.length, eventsLast24Hours: last24h.length,
      securitySignals: last24h.filter(event => event.severity === "warning" || event.severity === "high").length,
      bySeverity, activeSessions: sessions.size, hourly,
      recentEvents: events.slice(0, 8)
    }});
  } catch {
    res.status(500).json({ ok: false, error: "Unable to load dashboard data" });
  }
});

router.get("/events", authenticate, (req, res) => {
  const page = boundedInt(req.query.page, 1, 1, 100000);
  const limit = boundedInt(req.query.limit, 25, 1, 100);
  const severity = safeText(req.query.severity).toLowerCase();
  const type = safeText(req.query.type).toLowerCase();
  const search = safeText(req.query.search).toLowerCase();
  const all = eventStore.listEvents(5000);
  const filtered = all.filter(event => {
    if (severity && severity !== "all" && event.severity !== severity) return false;
    if (type && type !== "all" && event.type !== type) return false;
    if (search && ![event.message, event.type, event.source, event.id].some(value => String(value || "").toLowerCase().includes(search))) return false;
    return true;
  });
  const start = (page - 1) * limit;
  res.json({ ok: true, page, limit, total: filtered.length, pages: Math.max(1, Math.ceil(filtered.length / limit)), events: filtered.slice(start, start + limit) });
});

router.get("/events/export", authenticate, (req, res) => {
  const severity = safeText(req.query.severity).toLowerCase();
  const type = safeText(req.query.type).toLowerCase();
  const search = safeText(req.query.search).toLowerCase();
  const events = eventStore.listEvents(5000).filter(event => {
    if (severity && severity !== "all" && event.severity !== severity) return false;
    if (type && type !== "all" && event.type !== type) return false;
    return !search || [event.message, event.type, event.source, event.id].some(value => String(value || "").toLowerCase().includes(search));
  });
  const rows = [["id", "timestamp", "type", "severity", "source", "message"],
    ...events.map(event => [event.id, event.timestamp, event.type, event.severity, event.source, event.message])];
  const csv = rows.map(row => row.map(escapeCsv).join(",")).join("\r\n");
  res.set("Content-Type", "text/csv; charset=utf-8");
  res.set("Content-Disposition", 'attachment; filename="verisecurify-security-events.csv"');
  res.send("\uFEFF" + csv);
});

router.get("/users", authenticate, (req, res) => {
  const page = boundedInt(req.query.page, 1, 1, 100000);
  const limit = boundedInt(req.query.limit, 25, 1, 100);
  const search = safeText(req.query.search).toLowerCase();
  const status = safeText(req.query.status).toLowerCase();
  const users = Object.values(userStore.loadUsers()).map(user => {
    const assessment = abuseDetector.assessAccount(user);
    return { ...publicUser(user), riskScore:assessment.score, riskLevel:assessment.level, riskReasons:assessment.reasons, signalCounts:assessment.signalCounts };
  }).filter(user => {
    if (status === "verified" && (!user.verified || user.malicious)) return false;
    if (status === "pending" && (user.verified || user.malicious)) return false;
    if (status === "malicious" && !user.malicious) return false;
    if (req.query.risk === "high" && user.riskLevel !== "high") return false;
    return !search || [user.name, user.email, user.id, user.source].some(value => String(value || "").toLowerCase().includes(search));
  }).sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  const start = (page - 1) * limit;
  res.json({ ok: true, page, limit, total: users.length, pages: Math.max(1, Math.ceil(users.length / limit)), users: users.slice(start, start + limit) });
});


router.post("/users/:id/mark-malicious", authenticate, (req, res) => {
  const id = String(req.params.id || "");
  if (!/^[a-f0-9]{32}$/i.test(id)) return res.status(400).json({ ok:false, error:"Invalid account ID" });
  const reason = safeText(req.body?.reason) || "Marked malicious by administrator";
  const user = userStore.markUserMalicious(id, reason);
  if (!user) return res.status(404).json({ ok:false, error:"Account not found" });
  audit("security.account_marked_malicious", "high", "An account was quarantined by an administrator.", "admin-console", { accountId:id });
  res.json({ ok:true, user:publicUser(user), message:"Account marked malicious and verification access revoked." });
});

router.post("/users/:id/clear-malicious", authenticate, (req, res) => {
  const id = String(req.params.id || "");
  if (!/^[a-f0-9]{32}$/i.test(id)) return res.status(400).json({ ok:false, error:"Invalid account ID" });
  const user = userStore.clearUserMalicious(id);
  if (!user) return res.status(404).json({ ok:false, error:"Account not found" });
  audit("security.account_malicious_cleared", "warning", "An administrator cleared an account malicious flag.", "admin-console", { accountId:id });
  res.json({ ok:true, user:publicUser(user), message:"Malicious flag cleared." });
});

router.delete("/users/:id", authenticate, (req, res) => {
  const id = String(req.params.id || "");
  if (!/^[a-f0-9]{32}$/i.test(id)) return res.status(400).json({ ok:false, error:"Invalid account ID" });
  const removed = userStore.removeUser(id);
  if (!removed) return res.status(404).json({ ok:false, error:"Account not found" });
  audit("security.account_removed", "warning", "An account was permanently removed by an administrator.", "admin-console", { accountId:id });
  res.json({ ok:true, message:"Account permanently removed." });
});

router.get("/health", authenticate, (req, res) => {
  const storage = eventStore.getEventFileStatus();
  const users = userStore.loadUsers();
  const healthy = storage.writable;
  res.status(healthy ? 200 : 503).json({ ok: healthy, status: healthy ? "operational" : "degraded",
    uptimeSeconds: Math.floor(process.uptime()), nodeVersion: process.version,
    environment: process.env.NODE_ENV || "development", userRecords: Object.keys(users).length,
    eventStorage: storage, checkedAt: new Date().toISOString()
  });
});

module.exports = router;
