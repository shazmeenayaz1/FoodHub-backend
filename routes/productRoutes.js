import express from 'express';
import { getProducts, getProductById, createProduct, updateProduct, deleteProduct } from '../controllers/productController.js';
import { upload } from '../middlewares/uploadMiddleware.js';
import { protect, requireAdmin } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.get('/get', getProducts);
router.get('/:id', getProductById);
router.post('/create', protect, requireAdmin, upload.array('images', 5), createProduct);
router.put('/update/:id', protect, requireAdmin, upload.array('images', 5), updateProduct);
router.delete('/:id', protect, requireAdmin, deleteProduct);

export default router;
