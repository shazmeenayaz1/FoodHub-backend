import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

dotenv.config();

export const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_PASSWORD,
  },
});

const APP_NAME = 'FOODHUB';

export const sendVerificationEmail = async (to, code) => {
  await transporter.sendMail({
    from: `"${APP_NAME}" <${process.env.GMAIL_USER}>`,
    to,
    subject: `${APP_NAME} - Verify Your Email`,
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
  await transporter.sendMail({
    from: `"${APP_NAME}" <${process.env.GMAIL_USER}>`,
    to,
    subject: `${APP_NAME} - Password Reset Code`,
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
