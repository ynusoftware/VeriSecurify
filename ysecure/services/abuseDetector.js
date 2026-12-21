const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const dataDir = path.join(__dirname, "..", "data");
const signalFile = path.join(dataDir, "abuse-signals.json");
const WINDOW_15M = 15 * 60 * 1000;
const WINDOW_24H = 24 * 60 * 60 * 1000;
const MAX_SIGNALS = 10000;

const ipHash = ip => {
  const secret = process.env.ABUSE_IP_HASH_SECRET || process.env.ADMIN_PASSWORD || "development-only-ip-hash-secret";
  return crypto.createHmac("sha256", secret).update(String(ip || "unknown")).digest("hex");
};
const readSignals = () => {
  try {
    const parsed = JSON.parse(fs.readFileSync(signalFile, "utf8"));
    return Array.isArray(parsed) ? parsed.filter(item => item && typeof item === "object") : [];
  } catch { return []; }
};
const writeSignals = signals => {
  fs.mkdirSync(dataDir, { recursive:true });
  const temporary = signalFile + "." + process.pid + ".tmp";
  fs.writeFileSync(temporary, JSON.stringify(signals.slice(-MAX_SIGNALS), null, 2), { encoding:"utf8", mode:0o600 });
  fs.renameSync(temporary, signalFile);
};

const recordSignal = ({ ip, type, accountId = null }) => {
  const now = Date.now();
  const allowed = new Set(["registration_attempt", "registration", "registration_rate_limited", "verification_failed", "resend_request", "resend_rate_limited"]);
  if (!allowed.has(type)) return null;
  const signals = readSignals().filter(item => now - Date.parse(item.timestamp) <= WINDOW_24H);
  const signal = {
    id: crypto.randomBytes(10).toString("hex"),
    ipHash: ipHash(ip),
    accountId: accountId ? String(accountId).slice(0, 64) : null,
    type,
    timestamp: new Date(now).toISOString()
  };
  signals.push(signal);
  writeSignals(signals);
  return signal;
};

const assessAccount = user => {
  if (user.malicious) return { score:100, level:"malicious", reasons:[`Manually marked malicious: ${String(user.maliciousReason || "administrator review").slice(0, 240)}`], signalCounts:{} };
  if (!user.ipHash) return { score:0, level:"low", reasons:["No recent registration IP signal is available."], signalCounts:{} };

  const now = Date.now();
  const related = readSignals().filter(signal => signal.ipHash === user.ipHash && now - Date.parse(signal.timestamp) <= WINDOW_24H);
  const recent = related.filter(signal => now - Date.parse(signal.timestamp) <= WINDOW_15M);
  const registrations24h = related.filter(signal => signal.type === "registration").length;
  const registrations15m = recent.filter(signal => ["registration", "registration_attempt", "registration_rate_limited"].includes(signal.type)).length;
  const failedVerifications = related.filter(signal => signal.type === "verification_failed" && (!signal.accountId || signal.accountId === user.id)).length;
  const resendRequests = recent.filter(signal => ["resend_request", "resend_rate_limited"].includes(signal.type)).length;
  const distinctAccounts = new Set(related.filter(signal => signal.type === "registration" && signal.accountId).map(signal => signal.accountId)).size;

  let score = 0;
  const reasons = [];
  if (registrations15m >= 10) { score += 50; reasons.push("10 or more registration attempts from the same network in 15 minutes."); }
  else if (registrations15m >= 5) { score += 30; reasons.push("5 or more registration attempts from the same network in 15 minutes."); }
  if (distinctAccounts >= 6) { score += 40; reasons.push("6 or more accounts registered from the same network in 24 hours."); }
  else if (distinctAccounts >= 3) { score += 25; reasons.push("3 or more accounts registered from the same network in 24 hours."); }
  if (failedVerifications >= 5) { score += 30; reasons.push("Repeated failed verification attempts."); }
  if (resendRequests >= 4) { score += 15; reasons.push("Repeated verification-email resend requests."); }
  score = Math.min(100, score);
  return {
    score,
    level: score >= 60 ? "high" : score >= 30 ? "medium" : "low",
    reasons: reasons.length ? reasons : ["No strong abuse pattern detected."],
    signalCounts: { registrations15m, registrations24h, distinctAccounts, failedVerifications, resendRequests }
  };
};

module.exports = { recordSignal, assessAccount, ipHash };
