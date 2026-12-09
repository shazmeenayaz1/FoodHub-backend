import express from 'express';
import { protect, requireAdmin } from '../middlewares/authMiddleware.js';
import { updateMaintenance } from '../controllers/maintenanceController.js';
import { updateDiscount } from '../controllers/productController.js';
import {
  getAdminStats,
  getAdminOrders,
  updateOrderStatusAdmin,
} from '../controllers/adminController.js';

const router = express.Router();

router.use(protect, requireAdmin);
router.patch('/discounts', updateDiscount);
router.get('/stats', getAdminStats);
router.get('/orders', getAdminOrders);
router.patch('/orders/:id/status', updateOrderStatusAdmin);
router.patch('/maintenance', updateMaintenance);

export default router;
