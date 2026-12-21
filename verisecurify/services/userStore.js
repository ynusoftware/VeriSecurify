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

const registerUser = (email, name, phone, source) => {
  const users = loadUsers();
  const userId = crypto.randomBytes(16).toString("hex");
  users[userId] = {
    id:userId, email:String(email).trim().toLowerCase(), name:String(name).trim(),
    phone:String(phone || ""), source, verificationToken:generateVerificationToken(),
    verified:false, createdAt:new Date().toISOString(), updatedAt:new Date().toISOString()
  };
  saveUsers(users);
  return users[userId];
};

const verifyUserByToken = token => {
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/i.test(token)) return null;
  const users = loadUsers();
  for (const user of Object.values(users)) {
    if (user.verificationToken && crypto.timingSafeEqual(Buffer.from(user.verificationToken), Buffer.from(token))) {
      user.verified = true;
      user.verificationToken = null;
      user.updatedAt = new Date().toISOString();
      saveUsers(users);
      return user;
    }
  }
  return null;
};

const findUserByEmail = email => {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  return Object.values(loadUsers()).find(user => user.email.toLowerCase() === normalizedEmail) || null;
};
const findUserByOAuthId = (provider, providerId) =>
  Object.values(loadUsers()).find(user => user[`${provider}Id`] === providerId) || null;

const registerOAuthUser = (provider, providerId, email, name, photo) => {
  const existing = findUserByOAuthId(provider, providerId);
  if (existing) {
    existing.updatedAt = new Date().toISOString();
    const users = loadUsers(); users[existing.id] = existing; saveUsers(users);
    return existing;
  }
  const existingEmail = findUserByEmail(email);
  if (existingEmail) {
    existingEmail[`${provider}Id`] = providerId;
    existingEmail.photo = photo;
    existingEmail.verified = true;
    existingEmail.updatedAt = new Date().toISOString();
    const users = loadUsers(); users[existingEmail.id] = existingEmail; saveUsers(users);
    return existingEmail;
  }
  const user = registerUser(email, name, "", provider);
  user[`${provider}Id`] = providerId;
  user.photo = photo;
  user.verified = true;
  user.verificationToken = null;
  const users = loadUsers(); users[user.id] = user; saveUsers(users);
  return user;
};

const listVerifiedUsers = () => Object.values(loadUsers()).filter(user => user.verified);
module.exports = { registerUser, verifyUserByToken, findUserByEmail, findUserByOAuthId, registerOAuthUser, listVerifiedUsers, loadUsers };
