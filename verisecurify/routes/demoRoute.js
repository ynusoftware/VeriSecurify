const express = require("express");
const eventStore = require("../services/eventStore");

const router = express.Router();
const demoRate = new Map();
const actions = {
  registration: { type: "demo.registration", severity: "info", message: "A simulated account registration was submitted." },
  verification: { type: "demo.verification", severity: "info", message: "A simulated verification completed successfully." },
  rate_limit: { type: "demo.rate_limit", severity: "warning", message: "A simulated rate-limit threshold was reached." },
  request_check: { type: "demo.request_check", severity: "info", message: "A simulated request passed the demo security checks." }
};

router.post("/event", (req, res) => {
  const now = Date.now(), key = req.ip || "unknown";
  const recent = (demoRate.get(key) || []).filter(time => now - time < 60_000);
  if (recent.length >= 12) return res.status(429).json({ ok: false, error: "Demo rate limit reached. Wait one minute." });
  recent.push(now); demoRate.set(key, recent);
  const action = typeof req.body.action === "string" ? req.body.action : "";
  if (!actions[action]) return res.status(400).json({ ok: false, error: "Unknown demo action" });
  const event = eventStore.recordEvent(actions[action]);
  res.status(201).json({ ok: true, event });
});
module.exports = router;
