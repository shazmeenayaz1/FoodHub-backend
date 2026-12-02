import express from 'express';
import { getCachedMedia } from '../controllers/mediaController.js';

const router = express.Router();

router.get('/', getCachedMedia);

export default router;
