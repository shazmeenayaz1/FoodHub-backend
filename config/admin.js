import bcrypt from 'bcryptjs';
import User from '../models/User.js';

export const adminEmail = 'shazmeenayaz1@gmail.com';

export const provisionAdmin = async (password) => {
  const passwordHash = await bcrypt.hash(password, 10);
  return User.findOneAndUpdate(
    { email: adminEmail },
    {
      $set: { password: passwordHash, role: 'admin', verified: true },
      $setOnInsert: { name: 'Shazmeen Ayaz' },
      $unset: {
        verificationCode: 1, verificationCodeExpires: 1,
        resetCode: 1, resetCodeExpires: 1,
        loginCodeHash: 1, loginCodeExpires: 1, loginCodeAttempts: 1,
      },
    },
    { upsert: true, new: true },
  );
};
