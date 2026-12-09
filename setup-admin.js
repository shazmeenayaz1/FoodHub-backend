import 'dotenv/config';
import mongoose from 'mongoose';
import { provisionAdmin } from './config/admin.js';

try {
  if (!process.env.ADMIN_PASSWORD || !process.env.DATABASE) {
    throw new Error('Set ADMIN_PASSWORD and DATABASE to configure the admin account.');
  }
  await mongoose.connect(process.env.DATABASE, { serverSelectionTimeoutMS: 10_000 });
  const admin = await provisionAdmin(process.env.ADMIN_PASSWORD);
  console.log(`Admin account configured for ${admin.email}.`);
} catch (error) {
  console.error('Admin setup failed:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
