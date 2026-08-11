import { v2 as cloudinary } from 'cloudinary';
import { CloudinaryStorage } from 'multer-storage-cloudinary';
import multer from 'multer';
import dotenv from 'dotenv';

dotenv.config();

// Configure Cloudinary
cloudinary.config({
    cloud_name: process.env.CLOUDINARY_NAME,
    api_key: process.env.CLOUDINARY_KEY,
    api_secret: process.env.CLOUDINARY_SECRET
});

// Configure Multer Storage Engine for Cloudinary
const storage = new CloudinaryStorage({
    cloudinary: cloudinary,
    params: {
        folder: 'ecommerce', // Folder name in Cloudinary
        secure: true, // Always return an https URL
        allowed_formats: ['jpg', 'png', 'jpeg', 'webp', 'heic', 'gif', 'bmp']
    }
});

// Export upload middleware
export const upload = multer({ storage: storage });
