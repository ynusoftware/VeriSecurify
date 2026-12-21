const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const dataDir = path.join(__dirname, "..", "data");
const eventFile = path.join(dataDir, "security-events.json");
const allowedTypes = new Set(["demo.registration", "demo.verification", "demo.rate_limit", "demo.request_check", "verification.website"]);
const allowedSeverities = new Set(["info", "warning", "high"]);

const readEvents = () => {
  try {
    if (!fs.existsSync(eventFile)) return [];
    const parsed = JSON.parse(fs.readFileSync(eventFile, "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
};

const recordEvent = ({ type, severity = "info", message, source = "platform" }) => {
  if (!allowedTypes.has(type) || !allowedSeverities.has(severity)) throw new Error("Unsupported event type or severity");
  fs.mkdirSync(dataDir, { recursive: true });
  const events = readEvents();
  const event = {
    id: crypto.randomBytes(12).toString("hex"),
    type, severity, message: String(message).slice(0, 180),
    source: String(source).slice(0, 40), timestamp: new Date().toISOString()
  };
  events.unshift(event);
  fs.writeFileSync(eventFile, JSON.stringify(events.slice(0, 1000), null, 2), "utf8");
  return event;
};

const listEvents = (limit = 100) => readEvents().slice(0, Math.max(1, Math.min(Number(limit) || 100, 1000)));
module.exports = { recordEvent, listEvents };
