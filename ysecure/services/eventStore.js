const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const dataDir = path.join(__dirname, "..", "data");
const eventFile = path.join(dataDir, "security-events.json");
const allowedTypes = new Set([
  "demo.registration", "demo.verification", "demo.rate_limit", "demo.request_check",
  "verification.website", "auth.registered", "auth.verified", "auth.login_failed",
  "security.admin_login", "security.admin_login_failed", "security.admin_logout",
  "security.rate_limited", "security.website_check",
  "security.account_marked_malicious", "security.account_malicious_cleared", "security.account_removed"
]);
const allowedSeverities = new Set(["info", "warning", "high"]);

const readEvents = () => {
  try {
    if (!fs.existsSync(eventFile)) return [];
    const parsed = JSON.parse(fs.readFileSync(eventFile, "utf8"));
    return Array.isArray(parsed) ? parsed.filter(item => item && typeof item === "object") : [];
  } catch {
    return [];
  }
};

const recordEvent = ({ type, severity = "info", message, source = "platform", metadata = {} }) => {
  if (!allowedTypes.has(type) || !allowedSeverities.has(severity)) {
    throw new Error("Unsupported event type or severity");
  }
  fs.mkdirSync(dataDir, { recursive: true });
  const events = readEvents();
  const safeMetadata = {};
  if (metadata && typeof metadata === "object" && !Array.isArray(metadata)) {
    for (const key of ["requestId", "category", "statusCode", "durationMs", "accountId", "riskScore"]) {
      const value = metadata[key];
      if (["string", "number", "boolean"].includes(typeof value)) safeMetadata[key] = String(value).slice(0, 80);
    }
  }
  const event = {
    id: crypto.randomBytes(12).toString("hex"),
    type,
    severity,
    message: String(message || "Security event").replace(/[\r\n\t]/g, " ").slice(0, 180),
    source: String(source || "platform").replace(/[\r\n\t]/g, " ").slice(0, 40),
    metadata: safeMetadata,
    timestamp: new Date().toISOString()
  };
  events.unshift(event);
  const temporaryFile = `${eventFile}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`;
  try {
    fs.writeFileSync(temporaryFile, JSON.stringify(events.slice(0, 5000), null, 2), { encoding: "utf8", mode: 0o600 });
    fs.renameSync(temporaryFile, eventFile);
  } catch (error) {
    try { if (fs.existsSync(temporaryFile)) fs.unlinkSync(temporaryFile); } catch {}
    throw error;
  }
  return event;
};

const listEvents = (limit = 100) => readEvents().slice(0, Math.max(1, Math.min(Number(limit) || 100, 5000)));
const getEventFileStatus = () => {
  try {
    fs.mkdirSync(dataDir, { recursive: true });
    return { writable: fs.accessSync(dataDir, fs.constants.W_OK) === undefined, eventFileExists: fs.existsSync(eventFile) };
  } catch {
    return { writable: false, eventFileExists: false };
  }
};

module.exports = { recordEvent, listEvents, getEventFileStatus };
