const express = require("express");
const userStore = require("../services/userStore");
const { logTransaction } = require("../services/loggerService");
const fs = require("fs");
const path = require("path");

const router = express.Router();

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "admin123";

const getClientIp = (req) => {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string") {
    return forwarded.split(",")[0].trim();
  }
  if (Array.isArray(forwarded)) {
    return forwarded[0].trim();
  }
  return req.ip || "unknown";
};

router.post("/login", (req, res) => {
  const { password } = req.body;
  
  if (!password || password !== ADMIN_PASSWORD) {
    res.status(401).json({ ok: false, error: "Invalid password" });
    return;
  }
  
  res.json({ ok: true, message: "Logged in successfully" });
});

router.get("/dashboard", (req, res) => {
  const auth = req.headers.authorization;
  
  if (!auth || auth !== `Bearer ${ADMIN_PASSWORD}`) {
    res.status(401).json({ ok: false, error: "Unauthorized" });
    return;
  }
  
  try {
    const users = userStore.loadUsers();
    const logFile = path.join(__dirname, "..", "ip-log.txt");
    
    let ipLog = [];
    if (fs.existsSync(logFile)) {
      const content = fs.readFileSync(logFile, "utf-8");
      ipLog = content.trim().split("\n").filter(line => line).map(line => {
        const [ip, timestamp] = line.split("|");
        return { ip, timestamp };
      });
    }
    
    const stats = {
      totalUsers: Object.keys(users).length,
      verifiedUsers: Object.values(users).filter(u => u.verified).length,
      totalLogins: ipLog.length,
      uniqueIps: [...new Set(ipLog.map(l => l.ip))].length,
      users: Object.values(users).map(u => ({
        id: u.id,
        email: u.email,
        name: u.name,
        verified: u.verified,
        createdAt: u.createdAt,
        source: u.source
      })),
      recentLogins: ipLog.slice(-10).reverse()
    };
    
    res.json({ ok: true, stats });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

router.get("/users", (req, res) => {
  const auth = req.headers.authorization;
  
  if (!auth || auth !== `Bearer ${ADMIN_PASSWORD}`) {
    res.status(401).json({ ok: false, error: "Unauthorized" });
    return;
  }
  
  const users = userStore.loadUsers();
  res.json({ 
    ok: true, 
    users: Object.values(users).map(u => ({
      id: u.id,
      email: u.email,
      name: u.name,
      phone: u.phone,
      verified: u.verified,
      source: u.source,
      createdAt: u.createdAt,
      updatedAt: u.updatedAt
    }))
  });
});

router.get("/logs", (req, res) => {
  const auth = req.headers.authorization;
  
  if (!auth || auth !== `Bearer ${ADMIN_PASSWORD}`) {
    res.status(401).json({ ok: false, error: "Unauthorized" });
    return;
  }
  
  try {
    const logFile = path.join(__dirname, "..", "ip-log.txt");
    const content = fs.readFileSync(logFile, "utf-8");
    const logs = content.trim().split("\n").filter(line => line).map(line => {
      const [ip, timestamp] = line.split("|");
      return { ip, timestamp };
    });
    
    res.json({ ok: true, logs });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

module.exports = router;
