import express from 'express';
import { getBanners, createBanner, updateBanner, deleteBanner } from '../controllers/bannerController.js';
import { upload } from '../middlewares/uploadMiddleware.js';
import { protect, requireAdmin } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.get('/get', getBanners);
router.post('/create', protect, requireAdmin, upload.single('image'), createBanner);
router.put('/update/:id', protect, requireAdmin, upload.single('image'), updateBanner);
router.delete('/:id', protect, requireAdmin, deleteBanner);

export default router;
