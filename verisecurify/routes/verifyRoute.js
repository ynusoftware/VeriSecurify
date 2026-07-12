const express = require("express");
const http = require("http");
const https = require("https");
const { logTransaction } = require("../services/loggerService");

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

const verifyWebsite = (targetUrl) => {
  return new Promise((resolve, reject) => {
    let parsedUrl;
    try {
      parsedUrl = new URL(targetUrl);
    } catch (error) {
      resolve({ verified: false, error: "Invalid URL" });
      return;
    }

    const client = parsedUrl.protocol === "https:" ? https : http;
    const request = client.get(parsedUrl, (response) => {
      response.resume();
      resolve({ verified: true, statusCode: response.statusCode, url: parsedUrl.toString() });
    });

    request.on("error", (error) => {
      resolve({ verified: false, error: error.message, url: parsedUrl.toString() });
    });
    request.setTimeout(5000, () => {
      request.destroy(new Error("Request timed out"));
    });
  });
};

router.get("/verify", async (req, res, next) => {
  try {
    const clientIp = getClientIp(req);
    const timestamp = new Date().toISOString();
    await logTransaction(clientIp, timestamp);
    const targetUrl = req.query.url || req.query.website;

    if (targetUrl) {
      const result = await verifyWebsite(targetUrl);
      res.json({ ok: true, ip: clientIp, verified: result.verified, statusCode: result.statusCode || null, url: result.url || targetUrl, message: result.verified ? "Website verification successful" : result.error || "Website verification failed" });
      return;
    }

    res.json({ ok: true, ip: clientIp, message: "Verification service ready", timestamp });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
module.exports.verifyWebsite = verifyWebsite;
module.exports.getClientIp = getClientIp;
