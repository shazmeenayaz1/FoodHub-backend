import express from 'express';
import { protect, requireAdmin } from '../middlewares/authMiddleware.js';
import {
  getMessages,
  sendMessage,
  getAdminThreads,
  sendAdminReply,
} from '../controllers/chatController.js';

const router = express.Router();

router.get('/messages', getMessages);
router.post('/messages', sendMessage);
router.get('/admin/threads', protect, requireAdmin, getAdminThreads);
router.post('/admin/reply', protect, requireAdmin, sendAdminReply);

export default router;
