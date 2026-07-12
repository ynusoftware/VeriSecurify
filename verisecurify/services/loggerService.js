const { execFile } = require("child_process");
const path = require("path");

const sanitizeInput = (value, maxLength) => {
  if (typeof value !== "string") {
    return "";
  }
  const stripped = value.replace(/[\r\n]/g, "");
  return stripped.slice(0, maxLength);
};

const logTransaction = (ipAddress, timestamp) => {
  return new Promise((resolve, reject) => {
    const sanitizedIp = sanitizeInput(ipAddress, 45);
    const sanitizedTimestamp = sanitizeInput(timestamp, 64);
    const pythonScript = path.join(__dirname, "..", "utils", "logProcessor.py");
    const workingDirectory = path.join(__dirname, "..");
    execFile("python3", [pythonScript, sanitizedIp, sanitizedTimestamp], { cwd: workingDirectory }, (error) => {
      if (error) {
        reject(error);
      } else {
        resolve();
      }
    });
  });
};

module.exports = { logTransaction };
