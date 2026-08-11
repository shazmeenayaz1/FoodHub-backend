import express from 'express';
import { protect } from '../middlewares/authMiddleware.js';
import {
  getAdminStats,
  getAdminOrders,
  updateOrderStatusAdmin,
} from '../controllers/adminController.js';

const router = express.Router();

// Enable protect middleware if logged in user is checked
router.get('/stats', getAdminStats);
router.get('/orders', getAdminOrders);
router.patch('/orders/:id/status', updateOrderStatusAdmin);

export default router;
