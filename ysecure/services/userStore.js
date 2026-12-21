const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const storageFile = path.join(__dirname, "..", "data", "users.json");
const dataDir = path.join(__dirname, "..", "data");
const ensureDataDir = () => { if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive:true }); };

const loadUsers = () => {
  ensureDataDir();
  try {
    if (fs.existsSync(storageFile)) return JSON.parse(fs.readFileSync(storageFile, "utf-8") || "{}");
  } catch { return {}; }
  return {};
};
const saveUsers = users => {
  ensureDataDir();
  const temporaryFile = `${storageFile}.tmp`;
  fs.writeFileSync(temporaryFile, JSON.stringify(users, null, 2), "utf-8");
  fs.renameSync(temporaryFile, storageFile);
};
const generateVerificationToken = () => crypto.randomBytes(32).toString("hex");

const registerUser = (email, name, phone, source, ipHash = null) => {
  const users = loadUsers();
  const userId = crypto.randomBytes(16).toString("hex");
  const verificationToken = generateVerificationToken();
  users[userId] = {
    id:userId, email:String(email).trim().toLowerCase(), name:String(name).trim(),
    phone:String(phone || ""), source, ipHash,
    malicious:false, verificationTokenHash:crypto.createHash("sha256").update(verificationToken).digest("hex"),
    verificationExpiresAt:new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    verified:false, createdAt:new Date().toISOString(), updatedAt:new Date().toISOString()
  };
  saveUsers(users);
  return { ...users[userId], verificationToken };
};

const verifyUserByToken = token => {
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/i.test(token)) return null;
  const users = loadUsers();
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  for (const user of Object.values(users)) {
    const storedHash = user.verificationTokenHash ||
      (user.verificationToken ? crypto.createHash("sha256").update(user.verificationToken).digest("hex") : null);
    const notExpired = !user.verificationExpiresAt || Date.parse(user.verificationExpiresAt) > Date.now();
    if (!user.malicious && storedHash && notExpired && crypto.timingSafeEqual(Buffer.from(storedHash), Buffer.from(tokenHash))) {
      user.verified = true;
      user.verificationToken = null;
      user.verificationTokenHash = null;
      user.verificationExpiresAt = null;
      user.updatedAt = new Date().toISOString();
      saveUsers(users);
      return user;
    }
  }
  return null;
};

const rotateVerificationToken = email => {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const users = loadUsers();
  const user = Object.values(users).find(item => item.email.toLowerCase() === normalizedEmail && !item.verified);
  if (!user || user.malicious) return null;
  const verificationToken = generateVerificationToken();
  user.verificationTokenHash = crypto.createHash("sha256").update(verificationToken).digest("hex");
  user.verificationToken = null;
  user.verificationExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  user.updatedAt = new Date().toISOString();
  saveUsers(users);
  return { email: user.email, name: user.name, verificationToken };
};

const findUserByEmail = email => {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  return Object.values(loadUsers()).find(user => user.email.toLowerCase() === normalizedEmail) || null;
};
const findUserByOAuthId = (provider, providerId) =>
  Object.values(loadUsers()).find(user => user[`${provider}Id`] === providerId) || null;

const registerOAuthUser = (provider, providerId, email, name, photo, ipHash = null) => {
  const existing = findUserByOAuthId(provider, providerId);
  if (existing) {
    if (existing.malicious) throw new Error("This account has been restricted. Contact the site administrator.");
    existing.updatedAt = new Date().toISOString();
    const users = loadUsers(); users[existing.id] = existing; saveUsers(users);
    return existing;
  }
  if (findUserByEmail(email)) {
    throw new Error("An account with this email already exists. Sign in using its existing verification method.");
  }
  const user = registerUser(email, name, "", provider, ipHash);
  user[`${provider}Id`] = providerId;
  user.photo = photo;
  user.verified = true;
  user.verificationToken = null;
  user.verificationTokenHash = null;
  user.verificationExpiresAt = null;
  const users = loadUsers(); users[user.id] = user; saveUsers(users);
  return user;
};


const markUserMalicious = (id, reason) => {
  const users = loadUsers();
  const user = users[id];
  if (!user) return null;
  user.malicious = true;
  user.maliciousAt = new Date().toISOString();
  user.maliciousReason = String(reason || "Marked malicious by administrator").trim().slice(0, 240);
  user.verificationToken = null;
  user.verificationTokenHash = null;
  user.verificationExpiresAt = null;
  user.updatedAt = new Date().toISOString();
  saveUsers(users);
  return user;
};
const clearUserMalicious = id => {
  const users = loadUsers();
  const user = users[id];
  if (!user) return null;
  user.malicious = false;
  user.maliciousAt = null;
  user.maliciousReason = null;
  user.updatedAt = new Date().toISOString();
  saveUsers(users);
  return user;
};
const removeUser = id => {
  const users = loadUsers();
  if (!users[id]) return null;
  const removed = users[id];
  delete users[id];
  saveUsers(users);
  return removed;
};

const listVerifiedUsers = () => Object.values(loadUsers()).filter(user => user.verified && !user.malicious);
module.exports = { registerUser, verifyUserByToken, findUserByEmail, findUserByOAuthId, registerOAuthUser, listVerifiedUsers, loadUsers, rotateVerificationToken, markUserMalicious, clearUserMalicious, removeUser };
