const express = require("express");
const passport = require("passport");
const GoogleStrategy = require("passport-google-oauth20").Strategy;
const DiscordStrategy = require("passport-discord").Strategy;
const userStore = require("../services/userStore");
const eventStore = require("../services/eventStore");
const abuseDetector = require("../services/abuseDetector");
const { logTransaction } = require("../services/loggerService");
const { sendVerificationEmail } = require("../services/emailService");

const router = express.Router();
const rateBuckets = new Map();
const RATE_WINDOW_MS = 15 * 60 * 1000;
const consumeRateLimit = (key, max) => {
  const now = Date.now();
  const recent = (rateBuckets.get(key) || []).filter(time => now - time < RATE_WINDOW_MS);
  if (recent.length >= max) {
    rateBuckets.set(key, recent);
    return false;
  }
  recent.push(now);
  if (rateBuckets.size >= 5000 && !rateBuckets.has(key)) rateBuckets.delete(rateBuckets.keys().next().value);
  rateBuckets.set(key, recent);
  return true;
};
const getClientIp = req => req.ip || "unknown";
const audit = (type, severity, message, source = "authentication-api") => {
  try { eventStore.recordEvent({ type, severity, message, source }); } catch {}
};

passport.serializeUser((user, done) => done(null, user.id));
passport.deserializeUser((id, done) => {
  const users = userStore.loadUsers();
  done(null, users[id] && !users[id].malicious ? users[id] : null);
});

if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: process.env.GOOGLE_CALLBACK_URL || process.env.CALLBACK_URL || "http://localhost:3000/auth/google/callback"
  }, (accessToken, refreshToken, profile, done) => {
    const email = profile.emails?.[0]?.value;
    const verifiedEmail = profile._json?.email_verified === true || profile.emails?.[0]?.verified === true;
    if (!email || !verifiedEmail) return done(new Error("Google must provide a verified email address"));
    try {
      const user = userStore.registerOAuthUser("google", profile.id, email, profile.displayName || "Google user", profile.photos?.[0]?.value || "");
      done(null, user);
    } catch (error) { done(error); }
  }));
}

if (process.env.DISCORD_CLIENT_ID && process.env.DISCORD_CLIENT_SECRET) {
  passport.use(new DiscordStrategy({
    clientID: process.env.DISCORD_CLIENT_ID,
    clientSecret: process.env.DISCORD_CLIENT_SECRET,
    callbackURL: process.env.DISCORD_CALLBACK_URL || process.env.CALLBACK_URL || "http://localhost:3000/auth/discord/callback"
  }, (accessToken, refreshToken, profile, done) => {
    if (!profile.email || !(profile.verified === true || profile._json?.verified === true)) {
      return done(new Error("Discord must provide a verified email address"));
    }
    const avatarUrl = profile.avatar ? `https://cdn.discordapp.com/avatars/${profile.id}/${profile.avatar}.png` : "";
    try {
      const user = userStore.registerOAuthUser("discord", profile.id, profile.email, profile.username || "Discord user", avatarUrl);
      done(null, user);
    } catch (error) { done(error); }
  }));
}

router.post("/register", async (req, res, next) => {
  const ip = getClientIp(req);
  abuseDetector.recordSignal({ ip, type:"registration_attempt" });
  if (!consumeRateLimit(`register:${ip}`, 5)) {
    abuseDetector.recordSignal({ ip, type:"registration_rate_limited" });
    audit("security.rate_limited", "warning", "Account registration was rate limited.");
    return res.status(429).json({ ok:false, error:"Too many registration attempts. Try again in 15 minutes." });
  }
  try {
    const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
    const phone = typeof req.body.phone === "string" ? req.body.phone.trim() : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || !name || email.length > 254 || name.length > 100 || phone.length > 32) {
      return res.status(400).json({ ok:false, error:"A valid email and name are required; input lengths must be within limits." });
    }
    if (userStore.findUserByEmail(email)) return res.status(409).json({ ok:false, error:"Email already registered" });

    const user = userStore.registerUser(email, name, phone, "email", abuseDetector.ipHash(ip));
    abuseDetector.recordSignal({ ip, type:"registration", accountId:user.id });
    await logTransaction(ip, new Date().toISOString());
    const emailResult = await sendVerificationEmail(email, user.verificationToken, name);
    audit("auth.registered", emailResult.success ? "info" : "warning", "A new email account registration was created.");
    const response = {
      ok:true, userId:user.id,
      message:"Registration received. Check your email for the verification link.",
      emailStatus:emailResult.success ? "sent" : "failed"
    };
    if (process.env.NODE_ENV === "development") {
      response.developmentVerificationToken = user.verificationToken;
      if (emailResult.previewUrl) response.developmentEmailPreviewUrl = emailResult.previewUrl;
      response.message = "Development registration created. Use the development token below to verify.";
    } else if (!emailResult.success) {
      response.message = "Registration was created, but email delivery failed. Contact the site administrator.";
    }
    res.status(201).json(response);
  } catch (error) { next(error); }
});

router.post("/resend-verification", async (req, res, next) => {
  const ip = getClientIp(req);
  abuseDetector.recordSignal({ ip, type:"resend_request" });
  if (!consumeRateLimit(`resend:${ip}`, 3)) {
    abuseDetector.recordSignal({ ip, type:"resend_rate_limited" });
    audit("security.rate_limited", "warning", "Verification email resend was rate limited.");
    return res.status(429).json({ ok:false, error:"Too many resend requests. Try again in 15 minutes." });
  }
  try {
    const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    if (email && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      const pending = userStore.rotateVerificationToken(email);
      if (pending) await sendVerificationEmail(pending.email, pending.verificationToken, pending.name);
    }
    res.json({ ok:true, message:"If the address has a pending account, a new verification email has been sent." });
  } catch (error) { next(error); }
});

router.get("/verify/:token", async (req, res, next) => {
  try {
    const user = userStore.verifyUserByToken(req.params.token);
    if (!user) {
      abuseDetector.recordSignal({ ip:getClientIp(req), type:"verification_failed" });
      return res.status(404).json({ ok:false, error:"Invalid or expired verification token" });
    }
    await logTransaction(getClientIp(req), new Date().toISOString());
    audit("auth.verified", "info", "An account email address was verified.");
    res.json({ ok:true, userId:user.id, email:user.email, verified:true, message:"Email verification successful" });
  } catch (error) { next(error); }
});

router.get("/google", passport.authenticate("google", { scope:["profile", "email"] }));
router.get("/google/callback", passport.authenticate("google", { failureRedirect:"/" }), async (req, res, next) => {
  try {
    await logTransaction(getClientIp(req), new Date().toISOString());
    audit("auth.verified", "info", "An account signed in through Google OAuth.");
    res.json({ ok:true, userId:req.user.id, email:req.user.email, verified:true, provider:"google" });
  } catch (error) { next(error); }
});
router.get("/discord", passport.authenticate("discord", { scope:["identify", "email"] }));
router.get("/discord/callback", passport.authenticate("discord", { failureRedirect:"/" }), async (req, res, next) => {
  try {
    await logTransaction(getClientIp(req), new Date().toISOString());
    audit("auth.verified", "info", "An account signed in through Discord OAuth.");
    res.json({ ok:true, userId:req.user.id, email:req.user.email, verified:true, provider:"discord" });
  } catch (error) { next(error); }
});

module.exports = router;
