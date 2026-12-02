import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { sendVerificationEmail, sendResetCodeEmail } from '../config/email.js';

const generateCode = () =>
  Math.floor(100000 + Math.random() * 900000).toString();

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
    const { name, email, password, phone, role } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'All fields are required' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });

    if (existing && existing.verified) {
      return res.status(400).json({ success: false, message: 'Account already exists. Please login.' });
    }

    const hashed = await bcrypt.hash(password, 10);
    const code = generateCode();
    const uploadedImage = getUploadedImageUrl(req);

    let user;
    if (existing && !existing.verified) {
      // Allow unverified accounts to re-register and receive a fresh verification code
      existing.name = String(name).trim();
      existing.password = hashed;
      existing.phone = phone || existing.phone || '';
      if (uploadedImage) existing.image = uploadedImage;
      existing.verificationCode = code;
      existing.verificationCodeExpires = Date.now() + 10 * 60 * 1000;
      user = await existing.save();
    } else {
      user = await User.create({
        name: String(name).trim(),
        email: normalizedEmail,
        password: hashed,
        phone: phone || '',
        image: uploadedImage,
        role: role === 'admin' ? 'admin' : 'user',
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
