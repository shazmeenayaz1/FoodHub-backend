import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import connectDB from './config/db.js';
import bannerRoutes from './routes/bannerRoutes.js';
import categoryRoutes from './routes/categoryRoutes.js';
import productRoutes from './routes/productRoutes.js';
import authRoutes from './routes/authRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import mediaRoutes from './routes/mediaRoutes.js';
import chatRoutes from './routes/chatRoutes.js';
import { getMaintenance } from './controllers/maintenanceController.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check
app.get('/', (req, res) => {
  res.status(200).json({ success: true, message: 'FoodHub API is running' });
});

// Serve static images from public folder
app.use('/images', express.static(path.join(__dirname, 'public', 'images')));

// Ensure MongoDB connection is established before handling API/DB routes (required in serverless environments like Vercel)
app.use(async (req, res, next) => {
  if (req.path === '/' || req.path.startsWith('/images')) {
    return next();
  }
  const connected = await connectDB();
  if (!connected) {
    return res.status(503).json({
      success: false,
      message: 'Database connection unavailable. Please try again.',
    });
  }
  return next();
});

// Mount Routes
app.use('/banners', bannerRoutes);
app.use('/categories', categoryRoutes);
app.use('/products', productRoutes);
app.use('/auth', authRoutes);
app.use('/orders', orderRoutes);
app.use('/admin', adminRoutes);
app.use('/media', mediaRoutes);
app.use('/chat', chatRoutes);
app.get('/maintenance', getMaintenance);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

// Global error handler (ensures multer/cloudinary/unexpected errors return JSON)
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  const status = err.status || err.statusCode || 500;
  res.status(status).json({
    success: false,
    message: err.message || 'Internal server error',
  });
});

export default app;
