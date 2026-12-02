import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

dotenv.config();

const gmailUser = (process.env.GMAIL_USER || '').trim();
const gmailPassword = (process.env.GMAIL_PASSWORD || '').replace(/\s/g, '');

const createTransport = (port, secure, pool = false) =>
  nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port,
    secure,
    pool,
    maxConnections: 3,
    family: 4,
    auth: {
      user: gmailUser,
      pass: gmailPassword,
    },
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 25000,
    tls: {
      rejectUnauthorized: false,
    },
  });

// Primary pooled SSL transport on port 465 (much faster and more reliable than 587)
export const transporter = createTransport(465, true, true);

const sendWithFallback = async (mailOptions) => {
  if (!gmailUser || !gmailPassword) {
    throw new Error('Email service credentials (GMAIL_USER / GMAIL_PASSWORD) are not configured.');
  }

  try {
    const info = await transporter.sendMail(mailOptions);
    if (info.rejected && info.rejected.length > 0 && (!info.accepted || info.accepted.length === 0)) {
      throw new Error(`Recipient rejected: ${info.rejected.join(', ')}`);
    }
    return info;
  } catch (firstError) {
    console.error('Gmail port 465 failed:', firstError.message);
    const fallbackTransport = createTransport(587, false, false);
    try {
      const info = await fallbackTransport.sendMail(mailOptions);
      if (info.rejected && info.rejected.length > 0 && (!info.accepted || info.accepted.length === 0)) {
        throw new Error(`Recipient rejected: ${info.rejected.join(', ')}`);
      }
      return info;
    } catch (secondError) {
      throw new Error(`Gmail email delivery failed: ${secondError.message}`);
    } finally {
      fallbackTransport.close();
    }
  }
};

const APP_NAME = 'FOODHUB';

export const sendVerificationEmail = async (to, code) => {
  await sendWithFallback({
    from: `"${APP_NAME}" <${gmailUser}>`,
    replyTo: gmailUser,
    to,
    subject: `${APP_NAME} - Verify Your Email (${code})`,
    text: `Hello,\n\nThanks for signing up on ${APP_NAME}!\nYour email verification code is: ${code}\n\nThis code is valid for 10 minutes.\n\nIf you didn't request this, you can ignore this email.`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:20px;border:1px solid #eee;border-radius:12px;">
        <h2 style="color:#ff6600;text-align:center;">${APP_NAME}</h2>
        <p>Hello,</p>
        <p>Thanks for signing up! Use the code below to verify your email address:</p>
        <p style="text-align:center;font-size:32px;letter-spacing:8px;font-weight:bold;color:#111;">${code}</p>
        <p>This code is valid for <b>10 minutes</b>.</p>
        <p style="color:#888;font-size:12px;">If you didn't request this, you can ignore this email.</p>
      </div>
    `,
  });
};

export const sendResetCodeEmail = async (to, code) => {
  await sendWithFallback({
    from: `"${APP_NAME}" <${gmailUser}>`,
    replyTo: gmailUser,
    to,
    subject: `${APP_NAME} - Password Reset Code (${code})`,
    text: `Hello,\n\nWe received a request to reset your ${APP_NAME} password.\nYour reset code is: ${code}\n\nThis code is valid for 10 minutes.\n\nIf you didn't request this, you can ignore this email.`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:20px;border:1px solid #eee;border-radius:12px;">
        <h2 style="color:#ff6600;text-align:center;">${APP_NAME}</h2>
        <p>Hello,</p>
        <p>We received a request to reset your password. Use this code to continue:</p>
        <p style="text-align:center;font-size:32px;letter-spacing:8px;font-weight:bold;color:#111;">${code}</p>
        <p>This code is valid for <b>10 minutes</b>.</p>
        <p style="color:#888;font-size:12px;">If you didn't request this, you can ignore this email.</p>
      </div>
    `,
  });
};
