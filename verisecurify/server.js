const express = require("express");
const passport = require("passport");
const path = require("path");
const config = require("./config/serverConfig");
const applyProxyTrust = require("./middleware/proxyHandler");
const securityHeaders = require("./middleware/securityHeaders");
const verifyRoute = require("./routes/verifyRoute");
const authRoute = require("./routes/authRoute");
const adminRoute = require("./routes/adminRoute");
const demoRoute = require("./routes/demoRoute");

const app = express();
app.use(express.json({ limit: "32kb" }));
applyProxyTrust(app);
app.use(securityHeaders);
app.use(passport.initialize());
app.use(express.static(path.join(__dirname, "public")));

app.get("/", (req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.get("/admin", (req, res) => res.sendFile(path.join(__dirname, "public", "admin.html")));
app.get("/demo", (req, res) => res.sendFile(path.join(__dirname, "public", "demo.html")));

app.use("/auth", authRoute);
app.use("/admin", adminRoute);
app.use("/demo", demoRoute);
app.use(verifyRoute);

app.use((err, req, res, next) => {
  res.status(500).json({ ok: false, message: "Internal Server Error" });
});

app.listen(config.port, () => {
  console.log(`VeriSecurify listening on port ${config.port}`);
  console.log(`Web UI: http://localhost:${config.port}/`);
  console.log(`Admin Dashboard: http://localhost:${config.port}/admin`);
  console.log(`Demo Lab: http://localhost:${config.port}/demo`);
});
