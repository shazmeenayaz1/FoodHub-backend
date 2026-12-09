import express from 'express';
import { upload } from '../middlewares/uploadMiddleware.js';
import { protect } from '../middlewares/authMiddleware.js';
import {
  register,
  verifyEmail,
  resendVerification,
  login,
  requestLoginCode,
  verifyLoginCode,
  forgotPassword,
  resetPassword,
  updateProfile,
} from '../controllers/authController.js';

const router = express.Router();

router.post('/register', upload.single('image'), register);
router.post('/verify', verifyEmail);
router.post('/resend-verify', resendVerification);
router.post('/login', login);
router.post('/login-code', requestLoginCode);
router.post('/verify-login', verifyLoginCode);
router.post('/forgot', forgotPassword);
router.post('/reset', resetPassword);
router.post('/update', protect, upload.single('image'), updateProfile);

export default router;
