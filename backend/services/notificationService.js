const { pool } = require('../config/db');
const nodemailer = require('nodemailer');

let mailTransporter = null;
if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD) {
  mailTransporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    secure: process.env.SMTP_PORT === '465',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASSWORD
    }
  });
}

async function createNotification({ userId, title, message, type = 'INFO', link = null, sendEmail = false, recipientEmail = null }) {
  try {
    // 1. In-app notification
    await pool.query(
      `INSERT INTO notifications (user_id, title, message, type, link) VALUES (?, ?, ?, ?, ?)`,
      [userId, title, message, type, link]
    );

    // 2. Optional Email notification if SMTP configured
    if (sendEmail && recipientEmail && mailTransporter) {
      mailTransporter.sendMail({
        from: process.env.EMAIL_FROM || 'PlacementPro <noreply@placementpro.edu>',
        to: recipientEmail,
        subject: `[PlacementPro] ${title}`,
        text: message,
        html: `<div style="font-family: Arial, sans-serif; padding: 20px;">
          <h2 style="color: #1e3a8a;">${title}</h2>
          <p style="font-size: 15px; color: #374151;">${message}</p>
          ${link ? `<a href="${process.env.FRONTEND_URL || 'http://localhost:5173'}${link}" style="display: inline-block; background-color: #1e3a8a; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; margin-top: 15px;">View in Portal</a>` : ''}
          <hr style="margin-top: 30px; border: 0; border-top: 1px solid #e5e7eb;" />
          <small style="color: #9ca3af;">PlacementPro – Campus Recruitment Management System</small>
        </div>`
      }).catch(err => console.error('[NotificationService] Email delivery failed:', err.message));
    }
  } catch (error) {
    console.error('[NotificationService] Failed to create notification:', error.message);
  }
}

module.exports = {
  createNotification
};
