import express from 'express';
import { protect } from '../middlewares/authMiddleware.js';
import {
  createOrder,
  getMyOrders,
  getOrderById,
} from '../controllers/orderController.js';

const router = express.Router();

// Every order route requires an authenticated (logged-in) user.
router.use(protect);

router.post('/create', createOrder);
router.get('/my', getMyOrders);
router.get('/:id', getOrderById);

export default router;
