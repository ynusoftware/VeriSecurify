const nodemailer = require("nodemailer");

let transporter = null;
let testTransport = false;

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[char]);

const getAppUrl = token => {
  const base = new URL(process.env.APP_URL || "http://localhost:3000");
  if (!["http:", "https:"].includes(base.protocol) || base.username || base.password) {
    throw new Error("APP_URL must be a valid HTTP or HTTPS base URL");
  }
  const url = new URL("/", base);
  url.searchParams.set("token", token);
  return url.toString();
};

const initializeEmailService = async () => {
  if (transporter) return transporter;
  if (process.env.SMTP_HOST && process.env.SMTP_PORT) {
    const port = Number.parseInt(process.env.SMTP_PORT, 10);
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("SMTP_PORT is invalid");
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: process.env.SMTP_SECURE === "true",
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined
    });
  } else {
    if (process.env.NODE_ENV === "production") throw new Error("SMTP is not configured");
    const testAccount = await nodemailer.createTestAccount();
    testTransport = true;
    transporter = nodemailer.createTransport({
      host: "smtp.ethereal.email", port: 587, secure: false,
      auth: { user: testAccount.user, pass: testAccount.pass }
    });
  }
  return transporter;
};

const sendVerificationEmail = async (email, token, userName) => {
  try {
    if (!transporter) await initializeEmailService();
    const verificationUrl = getAppUrl(token);
    const safeName = escapeHtml(userName);
    const safeToken = escapeHtml(token);
    const safeUrl = escapeHtml(verificationUrl);
    const info = await transporter.sendMail({
      from: process.env.MAIL_FROM || "noreply@verisecurify.com",
      to: email,
      subject: "VeriSecurify - Verify Your Account",
      text: `Welcome, ${String(userName || "there")}! Verify your account using this link: ${verificationUrl}\nThis link expires in 24 hours.`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
          <div style="background:#174f91;color:white;padding:28px;text-align:center;border-radius:8px 8px 0 0">
            <h1 style="margin:0">VeriSecurify</h1><p>Secure Account Verification</p>
          </div>
          <div style="background:#f8f9fa;padding:36px;text-align:center">
            <h2>Welcome, ${safeName}!</h2>
            <p>Please verify your email address to complete registration.</p>
            <a href="${safeUrl}" style="display:inline-block;background:#245fa8;color:white;padding:13px 28px;text-decoration:none;border-radius:5px;font-weight:bold">Verify Account</a>
            <p style="margin-top:28px;color:#777;font-size:12px">This link expires in 24 hours. If you did not request this, ignore this email.</p>
            <p style="color:#999;font-size:11px">Verification token: <code>${safeToken}</code></p>
          </div>
        </div>`
    });
    return {
      success: true, messageId: info.messageId,
      previewUrl: testTransport ? nodemailer.getTestMessageUrl(info) : null
    };
  } catch (error) {
    console.error("Email send error:", error.message);
    return { success: false, error: error.message };
  }
};

module.exports = { sendVerificationEmail, initializeEmailService };
