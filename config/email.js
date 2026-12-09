import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
import { lookup } from 'node:dns/promises';

dotenv.config();

const gmailUser = (process.env.GMAIL_USER || '').trim();
const gmailPassword = (process.env.GMAIL_PASSWORD || '').replace(/\s/g, '');

const smtpHost = 'smtp.gmail.com';

const createTransport = (address, port, secure) =>
  nodemailer.createTransport({
    host: address,
    servername: smtpHost,
    port,
    secure,
    requireTLS: !secure,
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

const sendWithFallback = async (mailOptions) => {
  if (!gmailUser || !gmailPassword) {
    throw new Error('Email service credentials (GMAIL_USER / GMAIL_PASSWORD) are not configured.');
  }

  // Use the system resolver so VPN and local DNS settings apply to SMTP.
  const { address } = await lookup(smtpHost, { family: 4 });
  let lastError;
  for (const [port, secure] of [[465, true], [587, false]]) {
    const transport = createTransport(address, port, secure);
    try {
      const info = await transport.sendMail(mailOptions);
      if (info.rejected && info.rejected.length > 0 && (!info.accepted || info.accepted.length === 0)) {
        throw new Error(`Recipient rejected: ${info.rejected.join(', ')}`);
      }
      return info;
    } catch (error) {
      lastError = error;
    } finally {
      transport.close();
    }
  }
  throw new Error(`Gmail email delivery failed: ${lastError.message}`);
};

const APP_NAME = 'FOODHUB';

const orderStatusMessages = {
  Placed: 'Your order is pending confirmation.',
  Preparing: 'The kitchen is preparing your order.',
  'Out for Delivery': 'Your order is on its way.',
  Delivered: 'Your order has been marked as delivered.',
  Cancelled: 'Your order has been cancelled.',
};

export const sendOrderStatusEmail = async (to, orderId, status) => {
  const label = status === 'Placed' ? 'Pending' : status;
  await sendWithFallback({
    from: `"${APP_NAME}" <${gmailUser}>`,
    replyTo: gmailUser,
    to,
    subject: `${APP_NAME} order ${orderId} · ${label}`,
    text: `Hello,\n\n${orderStatusMessages[status]}\n\nOrder: ${orderId}\nStatus: ${label}\n\nOpen FoodHub and go to Orders to see your order details.`,
  });
};

export const sendVerificationEmail = async (to, code, { login = false } = {}) => {
  const purpose = login ? 'Login Code' : 'Verify Your Email';
  const instruction = login ? 'Use this code to log in.' : 'Use this code to verify your email address.';
  await sendWithFallback({
    from: `"${APP_NAME}" <${gmailUser}>`,
    replyTo: gmailUser,
    to,
    subject: `${APP_NAME} - ${purpose}`,
    text: `Hello,\n\n${instruction}\n\n${code}\n\nThis code is valid for 10 minutes.\n\nIf you didn't request this, you can ignore this email.`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:20px;border:1px solid #eee;border-radius:12px;">
        <h2 style="color:#ff6600;text-align:center;">${APP_NAME}</h2>
        <p>Hello,</p>
        <p>${instruction}</p>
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
