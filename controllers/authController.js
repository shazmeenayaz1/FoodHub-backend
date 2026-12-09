import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { createHmac, randomBytes, randomInt } from 'node:crypto';
import User from '../models/User.js';
import { sendVerificationEmail, sendResetCodeEmail } from '../config/email.js';
import { adminEmail } from '../config/admin.js';

const generateCode = () =>
  randomInt(100000, 1000000).toString();

const loginCodeLifetime = 10 * 60 * 1000;
const hashLoginCode = (email, code) =>
  createHmac('sha256', process.env.JWT_KEY).update(`login:${email}:${code}`).digest('hex');

export const requestLoginCode = async (req, res) => {
  try {
    const email = String(req.body.email ?? '').trim().toLowerCase();
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ success: false, message: 'Enter a valid email address.' });
    }
    if (email === adminEmail || await User.exists({ email, role: 'admin' })) {
      return res.status(400).json({ success: false, message: 'Use admin password login for this email.' });
    }

    const now = Date.now();
    const code = generateCode();
    const loginCodeHash = hashLoginCode(email, code);
    try {
      await User.findOneAndUpdate(
        { email, role: 'user', loginCodeExpires: { $not: { $gt: new Date(now + loginCodeLifetime - 60_000) } } },
        {
          $set: { loginCodeHash, loginCodeExpires: new Date(now + loginCodeLifetime), loginCodeAttempts: 5 },
          $setOnInsert: { name: email.split('@')[0], password: randomBytes(32).toString('hex') },
        },
        { upsert: true },
      );
    } catch (error) {
      if (error.code !== 11000) throw error;
      return res.status(429).json({ success: false, message: 'Please wait one minute before requesting another code.' });
    }

    try {
      await sendVerificationEmail(email, code, { login: true });
    } catch (error) {
      console.error('Login code delivery failed:', error.message);
      await User.updateOne({ email, loginCodeHash }, { $unset: { loginCodeHash: 1, loginCodeExpires: 1, loginCodeAttempts: 1 } });
      return res.status(502).json({ success: false, message: 'Could not send your login code. Please try again.' });
    }
    return res.json({ success: true, message: 'Login code sent to your email.' });
  } catch (error) {
    console.error('Login code request failed:', error.message);
    return res.status(500).json({ success: false, message: 'Could not request a login code.' });
  }
};

export const verifyLoginCode = async (req, res) => {
  try {
    const email = String(req.body.email ?? '').trim().toLowerCase();
    const code = String(req.body.code ?? '').trim();
    if (!email || email === adminEmail || !/^\d{6}$/.test(code)) {
      return res.status(400).json({ success: false, message: 'Enter your email and six-digit login code.' });
    }
    const loginCodeHash = hashLoginCode(email, code);
    const activeCode = {
      email,
      role: 'user',
      loginCodeExpires: { $gt: new Date() },
      loginCodeAttempts: { $gt: 0 },
    };
    const user = await User.findOneAndUpdate(
      { ...activeCode, loginCodeHash },
      [
        { $set: {
          password: { $cond: ['$verified', '$password', randomBytes(32).toString('hex')] },
          verified: true,
        } },
        { $unset: ['loginCodeHash', 'loginCodeAttempts', 'verificationCode', 'verificationCodeExpires'] },
      ],
      { new: true },
    );
    if (!user) {
      await User.updateOne({ ...activeCode, loginCodeHash: { $ne: loginCodeHash } }, { $inc: { loginCodeAttempts: -1 } });
      return res.status(400).json({ success: false, message: 'Invalid or expired login code. Request a new code if needed.' });
    }
    return res.json({ success: true, token: generateToken(user), data: user });
  } catch (error) {
    console.error('Login code verification failed:', error.message);
    return res.status(500).json({ success: false, message: 'Could not verify your login code.' });
  }
};

const generateToken = (user) =>
  jwt.sign({ id: user._id }, process.env.JWT_KEY, {
    expiresIn: process.env.JWT_EXPIRY || '1d',
  });

// Cloudinary uploads expose the URL on several fields depending on the
// multer-storage-cloudinary version. Grab whichever one is populated.
const getUploadedImageUrl = (req) => {
  if (!req.file) return '';
  return req.file.path || req.file.secure_url || req.file.url || '';
};

// POST /auth/register  (JSON or multipart with optional image)
export const register = async (req, res) => {
  try {
    const { name, email, password, phone } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'All fields are required' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (normalizedEmail === adminEmail || existing?.role === 'admin') {
      return res.status(400).json({ success: false, message: 'Use admin password login for this email.' });
    }

    if (existing && existing.verified) {
      return res.status(400).json({ success: false, message: 'Account already exists. Please login.' });
    }

    const hashed = await bcrypt.hash(password, 10);
    const code = generateCode();
    const uploadedImage = getUploadedImageUrl(req);

    let user;
    if (existing && !existing.verified) {
      // Allow unverified accounts to re-register and receive a fresh verification code
      user = await User.findOneAndUpdate(
        { _id: existing._id, verified: false, role: 'user' },
        {
          name: String(name).trim(),
          password: hashed,
          phone: phone || existing.phone || '',
          ...(uploadedImage ? { image: uploadedImage } : {}),
          verificationCode: code,
          verificationCodeExpires: Date.now() + 10 * 60 * 1000,
        },
        { new: true },
      );
      if (!user) return res.status(400).json({ success: false, message: 'Account already exists. Please login.' });
    } else {
      user = await User.create({
        name: String(name).trim(),
        email: normalizedEmail,
        password: hashed,
        phone: phone || '',
        image: uploadedImage,
        role: 'user',
        verified: false,
        verificationCode: code,
        verificationCodeExpires: Date.now() + 10 * 60 * 1000,
      });
    }

    try {
      await sendVerificationEmail(user.email, code);
      console.log(`Verification code email sent to: ${user.email}`);
    } catch (emailError) {
      console.error('Email send failed (register):', emailError.message);
      return res.status(502).json({
        success: false,
        message: 'Account created, but verification email could not be sent. Please try Resend Code.',
        data: user,
      });
    }

    res.status(201).json({
      success: true,
      message: 'Verification code sent to your email',
      data: user,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// POST /auth/verify
export const verifyEmail = async (req, res) => {
  try {
    const { email, code } = req.body;
    if (!email || !code) {
      return res.status(400).json({ success: false, message: 'Email and code are required' });
    }

    const user = await User.findOne({ email: String(email).trim().toLowerCase() });
    if (!user) return res.status(404).json({ success: false, message: 'Account not found' });
    if (user.verified) return res.status(400).json({ success: false, message: 'Account already verified' });
    if (user.verificationCode !== String(code).trim()) {
      return res.status(400).json({ success: false, message: 'Invalid code. Please try again.' });
    }
    if (user.verificationCodeExpires && Date.now() > user.verificationCodeExpires) {
      return res.status(400).json({ success: false, message: 'Code expired. Please resend a new code.' });
    }

    user.verified = true;
    user.verificationCode = null;
    user.verificationCodeExpires = null;
    await user.save();

    const token = generateToken(user);
    res.status(200).json({ success: true, message: 'Email verified successfully', token, data: user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// POST /auth/resend-verify
export const resendVerification = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ success: false, message: 'Email is required' });
    }
    const user = await User.findOne({ email: String(email).trim().toLowerCase() });
    if (!user) return res.status(404).json({ success: false, message: 'Account not found' });
    if (user.verified) return res.status(400).json({ success: false, message: 'Account already verified' });

    const code = generateCode();
    user.verificationCode = code;
    user.verificationCodeExpires = Date.now() + 10 * 60 * 1000;
    await user.save();

    try {
      await sendVerificationEmail(user.email, code);
    } catch (emailError) {
      console.error('Email send failed (resend):', emailError.message);
      return res.status(502).json({
        success: false,
        message: 'Could not send verification email. Please try again.'
      });
    }
    res.status(200).json({ success: true, message: 'New verification code sent to your email' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// POST /auth/login
export const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }

    const user = await User.findOne({ email: String(email).trim().toLowerCase() });
    if (!user) return res.status(400).json({ success: false, message: 'Invalid email or password' });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(400).json({ success: false, message: 'Invalid email or password' });

    if (!user.verified) {
      return res.status(403).json({ success: false, message: 'Please verify your email first' });
    }

    const token = generateToken(user);
    res.status(200).json({ success: true, message: 'Login successful', token, data: user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// POST /auth/forgot
export const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ success: false, message: 'Email is required' });

    const user = await User.findOne({ email: String(email).trim().toLowerCase() });
    if (!user) return res.status(404).json({ success: false, message: 'No account found with this email' });

    const code = generateCode();
    user.resetCode = code;
    user.resetCodeExpires = Date.now() + 10 * 60 * 1000;
    await user.save();

    try {
      await sendResetCodeEmail(user.email, code);
    } catch (emailError) {
      console.error('Email send failed (forgot):', emailError.message);
      return res.status(502).json({
        success: false,
        message: 'Could not send reset code email. Please try again.'
      });
    }
    res.status(200).json({ success: true, message: 'Reset code sent to your email' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// POST /auth/reset
export const resetPassword = async (req, res) => {
  try {
    const { email, code, newPassword } = req.body;
    if (!email || !code || !newPassword) {
      return res.status(400).json({ success: false, message: 'Email, code and new password are required' });
    }
    if (String(newPassword).length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
    }

    const user = await User.findOne({ email: String(email).trim().toLowerCase() });
    if (!user) return res.status(404).json({ success: false, message: 'Account not found' });
    if (user.resetCode !== String(code).trim()) {
      return res.status(400).json({ success: false, message: 'Invalid code. Please try again.' });
    }
    if (user.resetCodeExpires && Date.now() > user.resetCodeExpires) {
      return res.status(400).json({ success: false, message: 'Code expired. Please request a new code.' });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    user.resetCode = null;
    user.resetCodeExpires = null;
    await user.save();

    res.status(200).json({ success: true, message: 'Password reset successfully. Please login.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// POST /auth/update  (protected, multipart with optional image)
export const updateProfile = async (req, res) => {
  try {
    const { name, phone } = req.body;
    const update = {};
    if (name) update.name = name;
    if (phone !== undefined) update.phone = phone;
    const imageUrl = getUploadedImageUrl(req);
    if (imageUrl) update.image = imageUrl;

    const user = await User.findByIdAndUpdate(req.user._id, update, { new: true });
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    res.status(200).json({ success: true, message: 'Profile updated successfully', data: user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
