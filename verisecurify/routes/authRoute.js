const express = require("express");
const passport = require("passport");
const GoogleStrategy = require("passport-google-oauth20").Strategy;
const DiscordStrategy = require("passport-discord").Strategy;
const userStore = require("../services/userStore");
const { logTransaction } = require("../services/loggerService");
const { sendVerificationEmail } = require("../services/emailService");

const router = express.Router();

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

passport.serializeUser((user, done) => done(null, user.id));
passport.deserializeUser((id, done) => {
  const users = userStore.loadUsers();
  done(null, users[id] || null);
});

if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: process.env.CALLBACK_URL || "http://localhost:3000/auth/google/callback"
  }, (accessToken, refreshToken, profile, done) => {
    const user = userStore.registerOAuthUser("google", profile.id, profile.emails[0].value, profile.displayName, profile.photos[0].value);
    done(null, user);
  }));
}

if (process.env.DISCORD_CLIENT_ID && process.env.DISCORD_CLIENT_SECRET) {
  passport.use(new DiscordStrategy({
    clientID: process.env.DISCORD_CLIENT_ID,
    clientSecret: process.env.DISCORD_CLIENT_SECRET,
    callbackURL: process.env.CALLBACK_URL || "http://localhost:3000/auth/discord/callback"
  }, (accessToken, refreshToken, profile, done) => {
    const avatarUrl = profile.avatar ? `https://cdn.discordapp.com/avatars/${profile.id}/${profile.avatar}.png` : "";
    const user = userStore.registerOAuthUser("discord", profile.id, profile.email, profile.username, avatarUrl);
    done(null, user);
  }));
}

router.post("/register", async (req, res, next) => {
  try {
    const { email, name, phone } = req.body;
    const clientIp = getClientIp(req);
    
    if (!email || !name) {
      res.status(400).json({ ok: false, error: "Email and name are required" });
      return;
    }
    
    const existing = userStore.findUserByEmail(email);
    if (existing) {
      res.status(409).json({ ok: false, error: "Email already registered" });
      return;
    }
    
    const user = userStore.registerUser(email, name, phone || "", "email");
    await logTransaction(clientIp, new Date().toISOString());
    
    const emailResult = await sendVerificationEmail(email, user.verificationToken, name);
    
    const verificationLink = `${process.env.APP_URL || "http://localhost:3100"}/?token=${user.verificationToken}`;
    
    console.log(`[VERIFICATION] ${email} - Token: ${user.verificationToken}`);
    console.log(`[VERIFICATION] Link: ${verificationLink}`);
    
    res.json({ 
      ok: true, 
      userId: user.id,
      verificationToken: user.verificationToken,
      verificationLink: verificationLink,
      message: "Registration successful. Check your email or use the token below to verify.",
      emailStatus: emailResult.success ? "sent" : "failed - using fallback"
    });
  } catch (error) {
    next(error);
  }
});

router.get("/verify/:token", async (req, res, next) => {
  try {
    const { token } = req.params;
    const clientIp = getClientIp(req);
    
    const user = userStore.verifyUserByToken(token);
    
    if (!user) {
      res.status(404).json({ ok: false, error: "Invalid or expired verification token" });
      return;
    }
    
    await logTransaction(clientIp, new Date().toISOString());
    
    res.json({ ok: true, userId: user.id, email: user.email, verified: true, message: "Email verification successful" });
  } catch (error) {
    next(error);
  }
});

router.get("/google", passport.authenticate("google", { scope: ["profile", "email"] }));

router.get("/google/callback", passport.authenticate("google", { failureRedirect: "/" }), async (req, res, next) => {
  try {
    const clientIp = getClientIp(req);
    await logTransaction(clientIp, new Date().toISOString());
    res.json({ ok: true, userId: req.user.id, email: req.user.email, verified: true, provider: "google" });
  } catch (error) {
    next(error);
  }
});

router.get("/discord", passport.authenticate("discord"));

router.get("/discord/callback", passport.authenticate("discord", { failureRedirect: "/" }), async (req, res, next) => {
  try {
    const clientIp = getClientIp(req);
    await logTransaction(clientIp, new Date().toISOString());
    res.json({ ok: true, userId: req.user.id, email: req.user.email, verified: true, provider: "discord" });
  } catch (error) {
    next(error);
  }
});

router.get("/user/:userId", (req, res) => {
  const users = userStore.loadUsers();
  const user = users[req.params.userId];
  
  if (!user) {
    res.status(404).json({ ok: false, error: "User not found" });
    return;
  }
  
  res.json({ ok: true, user: { id: user.id, email: user.email, name: user.name, verified: user.verified, createdAt: user.createdAt } });
});

router.get("/users", (req, res) => {
  const verified = userStore.listVerifiedUsers();
  res.json({ ok: true, verified: verified.map(u => ({ id: u.id, email: u.email, name: u.name })) });
});

module.exports = router;
