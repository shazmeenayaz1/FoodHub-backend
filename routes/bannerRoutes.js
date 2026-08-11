import express from 'express';
import { getBanners, createBanner, updateBanner, deleteBanner } from '../controllers/bannerController.js';
import { upload } from '../middlewares/uploadMiddleware.js';

const router = express.Router();

router.get('/get', getBanners);
router.post('/create', upload.single('image'), createBanner);
router.put('/update/:id', upload.single('image'), updateBanner);
router.delete('/:id', deleteBanner);

export default router;
