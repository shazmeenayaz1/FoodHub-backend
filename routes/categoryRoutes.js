import express from 'express';
import { getCategories, createCategory, updateCategory, deleteCategory } from '../controllers/categoryController.js';
import { upload } from '../middlewares/uploadMiddleware.js';

const router = express.Router();

router.get('/get', getCategories);
router.post('/create', upload.single('image'), createCategory);
router.put('/update/:id', upload.single('image'), updateCategory);
router.delete('/:id', deleteCategory);

export default router;
