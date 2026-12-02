import dotenv from 'dotenv';
import nodemailer from 'nodemailer';

dotenv.config();

const pass = (process.env.GMAIL_PASSWORD || '').replace(/\s/g, '');

for (const config of [
  { port: 587, secure: false },
  { port: 465, secure: true },
]) {
  try {
    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: config.port,
      secure: config.secure,
      family: 4,
      auth: { user: process.env.GMAIL_USER, pass },
      tls: { rejectUnauthorized: false },
      connectionTimeout: 30000,
      greetingTimeout: 30000,
      socketTimeout: 40000,
    });

    const result = await transporter.sendMail({
      from: `FOODHUB <${process.env.GMAIL_USER}>`,
      to: process.env.GMAIL_USER,
      subject: 'FOODHUB verification test',
      text: 'Test code: 123456',
    });

    console.log(`SENT_PORT_${config.port}`);
    console.log(JSON.stringify({ accepted: result.accepted, rejected: result.rejected, messageId: result.messageId }));
    process.exit(0);
  } catch (error) {
    console.log(`FAILED_PORT_${config.port}: ${error.message}`);
  }
}

process.exit(1);
