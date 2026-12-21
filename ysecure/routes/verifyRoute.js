const express = require("express");
const http = require("http");
const https = require("https");
const dns = require("dns").promises;
const net = require("net");
const ipaddr = require("ipaddr.js");
const { logTransaction } = require("../services/loggerService");
const eventStore = require("../services/eventStore");

const router = express.Router();
const getClientIp = req => req.ip || "unknown";

const nonPublicIpv4Ranges = [ipaddr.parseCIDR("198.18.0.0/15")];

const isPublicAddress = address => {
  try {
    const parsed = ipaddr.process(String(address));
    if (parsed.range() !== "unicast") return false;
    if (parsed.kind() === "ipv4" && nonPublicIpv4Ranges.some(range => parsed.match(range))) return false;
    return true;
  } catch {
    return false;
  }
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
  const hostname = parsedUrl.hostname.replace(/^\[|\]$/g, "");
  if (!hostname || hostname.endsWith("%")) return { verified:false, error:"Invalid hostname" };

  let addresses;
  try {
    addresses = net.isIP(hostname)
      ? [{ address:hostname, family:net.isIP(hostname) }]
      : await dns.lookup(hostname, { all:true, verbatim:true });
  } catch { return { verified:false, error:"Hostname could not be resolved" }; }
  if (!addresses.length || addresses.some(item => !isPublicAddress(item.address))) {
    return { verified:false, error:"Private or reserved network destinations are not allowed" };
  }

  const selected = addresses[0];
  const client = parsedUrl.protocol === "https:" ? https : http;
  return new Promise(resolve => {
    const request = client.get(parsedUrl, {
      timeout:5000,
      lookup:(requestedHost, options, callback) => {
        if (options && options.all) callback(null, [selected]);
        else callback(null, selected.address, selected.family);
      }
    }, response => {
      const statusCode = response.statusCode;
      response.destroy();
      resolve({ verified:statusCode >= 200 && statusCode < 400, statusCode, url:parsedUrl.toString() });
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
        source:"verification-api",
        metadata:{ statusCode:result.statusCode || 0 }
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
