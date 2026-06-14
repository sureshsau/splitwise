// src/utils/email.js
const nodemailer = require('nodemailer');
const logger = require('./logger');

// Create transporter
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: process.env.SMTP_PORT === '465',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

// Verify connection
transporter.verify((error) => {
  if (error) {
    logger.warn('Email transporter not ready:', error.message);
  } else {
    logger.info('Email transporter ready');
  }
});

const emailTemplates = {
  verifyEmail: (data) => ({
    subject: 'Verify Your Email — SplitWise',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: 'Inter', Arial, sans-serif; background: #f8f9fa; margin: 0; padding: 0; }
          .container { max-width: 600px; margin: 40px auto; background: white; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.08); }
          .header { background: linear-gradient(135deg, #6366f1, #8b5cf6); padding: 40px; text-align: center; }
          .header h1 { color: white; margin: 0; font-size: 28px; }
          .body { padding: 40px; }
          .btn { display: inline-block; background: linear-gradient(135deg, #6366f1, #8b5cf6); color: white; padding: 14px 32px; border-radius: 8px; text-decoration: none; font-weight: 600; margin: 24px 0; }
          .footer { text-align: center; padding: 20px; color: #6b7280; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header"><h1>💸 SplitWise</h1></div>
          <div class="body">
            <h2>Welcome, ${data.name}! 👋</h2>
            <p>Thanks for signing up! Please verify your email address to get started.</p>
            <div style="text-align:center">
              <a href="${data.verificationUrl}" class="btn">Verify Email Address</a>
            </div>
            <p style="color:#6b7280;font-size:14px">This link expires in 24 hours. If you didn't create an account, please ignore this email.</p>
          </div>
          <div class="footer">© 2024 SplitWise. All rights reserved.</div>
        </div>
      </body>
      </html>
    `,
  }),

  resetPassword: (data) => ({
    subject: 'Reset Your Password — SplitWise',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; background: #f8f9fa; margin: 0; padding: 0; }
          .container { max-width: 600px; margin: 40px auto; background: white; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.08); }
          .header { background: linear-gradient(135deg, #ef4444, #f97316); padding: 40px; text-align: center; }
          .header h1 { color: white; margin: 0; font-size: 28px; }
          .body { padding: 40px; }
          .btn { display: inline-block; background: linear-gradient(135deg, #ef4444, #f97316); color: white; padding: 14px 32px; border-radius: 8px; text-decoration: none; font-weight: 600; margin: 24px 0; }
          .footer { text-align: center; padding: 20px; color: #6b7280; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header"><h1>🔐 Password Reset</h1></div>
          <div class="body">
            <h2>Hi ${data.name},</h2>
            <p>We received a request to reset your password. Click the button below to create a new password.</p>
            <div style="text-align:center">
              <a href="${data.resetUrl}" class="btn">Reset Password</a>
            </div>
            <p style="color:#6b7280;font-size:14px">This link expires in 1 hour. If you didn't request this, please ignore this email.</p>
          </div>
          <div class="footer">© 2024 SplitWise. All rights reserved.</div>
        </div>
      </body>
      </html>
    `,
  }),

  groupInvitation: (data) => ({
    subject: `You're invited to join "${data.groupName}" on SplitWise`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; background: #f8f9fa; margin: 0; padding: 0; }
          .container { max-width: 600px; margin: 40px auto; background: white; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.08); }
          .header { background: linear-gradient(135deg, #06b6d4, #6366f1); padding: 40px; text-align: center; }
          .header h1 { color: white; margin: 0; font-size: 24px; }
          .body { padding: 40px; }
          .btn { display: inline-block; background: linear-gradient(135deg, #06b6d4, #6366f1); color: white; padding: 14px 32px; border-radius: 8px; text-decoration: none; font-weight: 600; margin: 24px 0; }
          .info-box { background: #f3f4f6; border-radius: 8px; padding: 16px; margin: 16px 0; }
          .footer { text-align: center; padding: 20px; color: #6b7280; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header"><h1>🎉 You're Invited!</h1></div>
          <div class="body">
            <h2>Hi there!</h2>
            <p><strong>${data.inviterName}</strong> has invited you to join their group on SplitWise.</p>
            <div class="info-box">
              <p style="margin:0"><strong>Group:</strong> ${data.groupName}</p>
              <p style="margin:8px 0 0"><strong>Your Role:</strong> ${data.role}</p>
            </div>
            <div style="text-align:center">
              <a href="${data.inviteUrl}" class="btn">Accept Invitation</a>
            </div>
            <p style="color:#6b7280;font-size:14px">This invitation expires in 7 days.</p>
          </div>
          <div class="footer">© 2024 SplitWise. All rights reserved.</div>
        </div>
      </body>
      </html>
    `,
  }),

  settlementConfirmation: (data) => ({
    subject: `Settlement Confirmed — SplitWise`,
    html: `
      <!DOCTYPE html>
      <html>
      <body style="font-family:Arial,sans-serif;background:#f8f9fa">
        <div style="max-width:600px;margin:40px auto;background:white;border-radius:16px;overflow:hidden">
          <div style="background:linear-gradient(135deg,#10b981,#06b6d4);padding:40px;text-align:center">
            <h1 style="color:white;margin:0">✅ Settlement Confirmed</h1>
          </div>
          <div style="padding:40px">
            <h2>Payment Confirmed!</h2>
            <p><strong>${data.payerName}</strong> has paid <strong>${data.currency}${data.amount}</strong> to <strong>${data.payeeName}</strong>.</p>
            <p>Group: <strong>${data.groupName}</strong></p>
          </div>
        </div>
      </body>
      </html>
    `,
  }),
};

const sendEmail = async ({ to, template, data }) => {
  try {
    const { subject, html } = emailTemplates[template](data);
    await transporter.sendMail({
      from: process.env.EMAIL_FROM,
      to,
      subject,
      html,
    });
    logger.info(`Email sent: ${template} → ${to}`);
  } catch (error) {
    logger.error(`Email failed: ${template} → ${to}`, error.message);
    // Don't throw — email failures shouldn't break the app
  }
};

module.exports = { sendEmail };
