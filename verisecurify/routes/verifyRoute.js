const express = require("express");
const http = require("http");
const https = require("https");
const dns = require("dns").promises;
const net = require("net");
const { logTransaction } = require("../services/loggerService");
const eventStore = require("../services/eventStore");

const router = express.Router();

const getClientIp = req => {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string") return forwarded.split(",")[0].trim();
  if (Array.isArray(forwarded)) return forwarded[0].trim();
  return req.ip || "unknown";
};

const isPublicAddress = address => {
  const family = net.isIP(address);
  if (family === 4) {
    const octets = address.split(".").map(Number);
    const [a,b] = octets;
    return !(a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 192 && b === 0) ||
      (a === 198 && (b === 18 || b === 19)) || (a === 198 && b === 51) ||
      (a === 203 && b === 0));
  }
  if (family === 6) {
    const normalized = address.toLowerCase();
    if (normalized.startsWith("::ffff:")) return isPublicAddress(normalized.slice(7));
    return normalized.startsWith("2") || normalized.startsWith("3");
  }
  return false;
};

const verifyWebsite = async targetUrl => {
  let parsedUrl;
  try { parsedUrl = new URL(targetUrl); } catch { return { verified:false, error:"Invalid URL" }; }
  if (!["http:", "https:"].includes(parsedUrl.protocol) || parsedUrl.username || parsedUrl.password) {
    return { verified:false, error:"Only public HTTP or HTTPS URLs are allowed" };
  }
  if (parsedUrl.port && !["80", "443"].includes(parsedUrl.port)) {
    return { verified:false, error:"Only standard web ports are allowed" };
  }

  let addresses;
  try {
    addresses = net.isIP(parsedUrl.hostname)
      ? [{ address: parsedUrl.hostname, family: net.isIP(parsedUrl.hostname) }]
      : await dns.lookup(parsedUrl.hostname, { all:true, verbatim:true });
  } catch { return { verified:false, error:"Hostname could not be resolved" }; }
  if (!addresses.length || addresses.some(item => !isPublicAddress(item.address))) {
    return { verified:false, error:"Private or reserved network destinations are not allowed" };
  }

  const selected = addresses[0];
  const client = parsedUrl.protocol === "https:" ? https : http;
  return new Promise(resolve => {
    const request = client.get(parsedUrl, {
      timeout:5000,
      lookup:(hostname, options, callback) => callback(null, selected.address, selected.family)
    }, response => {
      response.resume();
      resolve({ verified:response.statusCode >= 200 && response.statusCode < 400, statusCode:response.statusCode, url:parsedUrl.toString() });
    });
    request.on("timeout", () => request.destroy(new Error("Request timed out")));
    request.on("error", () => resolve({ verified:false, error:"Website request failed or timed out", url:parsedUrl.toString() }));
  });
};

router.get("/verify", async (req, res, next) => {
  try {
    const clientIp = getClientIp(req);
    const timestamp = new Date().toISOString();
    await logTransaction(clientIp, timestamp);
    const targetUrl = req.query.url || req.query.website;
    if (targetUrl) {
      const result = await verifyWebsite(String(targetUrl));
      eventStore.recordEvent({
        type:"verification.website",
        severity:result.verified ? "info" : "warning",
        message:result.verified ? "A website reachability check completed." : "A website reachability check was rejected or failed.",
        source:"verification-api"
      });
      return res.json({ ok:true, ip:clientIp, verified:result.verified, statusCode:result.statusCode || null, url:result.url || null, message:result.verified ? "Website verification successful" : result.error || "Website verification failed" });
    }
    res.json({ ok:true, ip:clientIp, message:"Verification service ready", timestamp });
  } catch (error) { next(error); }
});

module.exports = router;
module.exports.verifyWebsite = verifyWebsite;
module.exports.getClientIp = getClientIp;
module.exports.isPublicAddress = isPublicAddress;
