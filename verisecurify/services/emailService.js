const nodemailer = require("nodemailer");

let transporter = null;

const initializeEmailService = async () => {
  if (transporter) return transporter;

  if (process.env.SMTP_HOST && process.env.SMTP_PORT) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT),
      secure: process.env.SMTP_SECURE === "true",
      auth: process.env.SMTP_USER ? {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      } : undefined
    });
  } else {
    const testAccount = await nodemailer.createTestAccount();
    transporter = nodemailer.createTransport({
      host: "smtp.ethereal.email",
      port: 587,
      secure: false,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass
      }
    });
  }
  
  return transporter;
};

const sendVerificationEmail = async (email, token, userName) => {
  try {
    if (!transporter) {
      await initializeEmailService();
    }

    const verificationUrl = `${process.env.APP_URL || "http://localhost:3000"}?token=${token}`;

    const mailOptions = {
      from: process.env.MAIL_FROM || "noreply@verisecurify.com",
      to: email,
      subject: "VeriSecurify - Verify Your Account",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background: linear-gradient(135deg, #1e5ba8 0%, #0d3f7a 100%); color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0;">
            <h1 style="margin: 0;">VeriSecurify</h1>
            <p style="margin: 8px 0 0 0; opacity: 0.9;">Secure Account Verification</p>
          </div>
          
          <div style="background: #f8f9fa; padding: 40px; text-align: center;">
            <h2 style="color: #333; margin: 0 0 20px 0;">Welcome, ${userName}!</h2>
            <p style="color: #666; line-height: 1.6; margin: 0 0 30px 0;">
              Please verify your email address to complete your account registration.
            </p>
            
            <div style="background: white; border: 2px solid #e0e0e0; padding: 20px; border-radius: 8px; margin: 30px 0;">
              <p style="margin: 0 0 10px 0; color: #999; font-size: 12px;">Verification Token:</p>
              <code style="display: block; background: #f5f5f5; padding: 15px; border-radius: 4px; word-break: break-all; color: #1e5ba8; font-size: 14px; font-weight: bold;">${token}</code>
            </div>
            
            <a href="${verificationUrl}" style="display: inline-block; background: linear-gradient(135deg, #1e5ba8 0%, #0d3f7a 100%); color: white; padding: 12px 30px; text-decoration: none; border-radius: 4px; font-weight: bold; margin: 20px 0;">Verify Account</a>
            
            <p style="color: #999; font-size: 12px; margin: 30px 0 0 0;">
              This link will expire in 24 hours. If you did not request this, please ignore this email.
            </p>
          </div>
        </div>
      `
    };

    const info = await transporter.sendMail(mailOptions);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error("Email send error:", error.message);
    return { success: false, error: error.message };
  }
};

module.exports = {
  sendVerificationEmail,
  initializeEmailService
};
