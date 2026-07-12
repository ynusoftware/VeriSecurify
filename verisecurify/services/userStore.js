const fs = require("fs");
const path = require("path");

const storageFile = path.join(__dirname, "..", "data", "users.json");
const dataDir = path.join(__dirname, "..", "data");

const ensureDataDir = () => {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
};

const loadUsers = () => {
  ensureDataDir();
  try {
    if (fs.existsSync(storageFile)) {
      const content = fs.readFileSync(storageFile, "utf-8");
      return JSON.parse(content || "{}");
    }
  } catch (error) {
    return {};
  }
  return {};
};

const saveUsers = (users) => {
  ensureDataDir();
  fs.writeFileSync(storageFile, JSON.stringify(users, null, 2), "utf-8");
};

const generateVerificationToken = () => {
  return require("crypto").randomBytes(32).toString("hex");
};

const registerUser = (email, name, phone, source) => {
  const users = loadUsers();
  const userId = require("crypto").randomBytes(16).toString("hex");
  
  users[userId] = {
    id: userId,
    email,
    name,
    phone,
    source,
    verificationToken: generateVerificationToken(),
    verified: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  
  saveUsers(users);
  return users[userId];
};

const verifyUserByToken = (token) => {
  const users = loadUsers();
  
  for (const [userId, user] of Object.entries(users)) {
    if (user.verificationToken === token) {
      user.verified = true;
      user.updatedAt = new Date().toISOString();
      saveUsers(users);
      return user;
    }
  }
  
  return null;
};

const findUserByEmail = (email) => {
  const users = loadUsers();
  
  for (const [userId, user] of Object.entries(users)) {
    if (user.email === email) {
      return user;
    }
  }
  
  return null;
};

const findUserByOAuthId = (provider, providerId) => {
  const users = loadUsers();
  
  for (const [userId, user] of Object.entries(users)) {
    if (user[`${provider}Id`] === providerId) {
      return user;
    }
  }
  
  return null;
};

const registerOAuthUser = (provider, providerId, email, name, photo) => {
  const existing = findUserByOAuthId(provider, providerId);
  
  if (existing) {
    existing.updatedAt = new Date().toISOString();
    return existing;
  }
  
  const user = registerUser(email, name, "", provider);
  user[`${provider}Id`] = providerId;
  user.photo = photo;
  user.verified = true;
  
  const users = loadUsers();
  users[user.id] = user;
  saveUsers(users);
  
  return user;
};

const listVerifiedUsers = () => {
  const users = loadUsers();
  return Object.values(users).filter(u => u.verified);
};

module.exports = {
  registerUser,
  verifyUserByToken,
  findUserByEmail,
  findUserByOAuthId,
  registerOAuthUser,
  listVerifiedUsers,
  loadUsers
};
