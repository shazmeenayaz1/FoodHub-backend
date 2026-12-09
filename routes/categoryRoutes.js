import express from 'express';
import { getCategories, createCategory, updateCategory, deleteCategory } from '../controllers/categoryController.js';
import { upload } from '../middlewares/uploadMiddleware.js';
import { protect, requireAdmin } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.get('/get', getCategories);
router.post('/create', protect, requireAdmin, upload.single('image'), createCategory);
router.put('/update/:id', protect, requireAdmin, upload.single('image'), updateCategory);
router.delete('/:id', protect, requireAdmin, deleteCategory);

export default router;
