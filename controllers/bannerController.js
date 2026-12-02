import mongoose from 'mongoose';
import Banner from '../models/Banner.js';

const getFileUrl = (file) => file?.path || file?.secure_url || file?.url || '';

export const getBanners = async (req, res) => {
    try {
        const banners = await Banner.find();
        res.status(200).json({ success: true, data: banners });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

export const createBanner = async (req, res) => {
    try {
        const bannerData = { ...req.body };

        // If an image was uploaded, store the Cloudinary URL
        if (req.file) {
            bannerData.image = getFileUrl(req.file);
        }

        const banner = await Banner.create(bannerData);
        res.status(201).json({ success: true, data: banner });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
};

export const updateBanner = async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ success: false, message: 'Banner not found' });
        }
        const updates = { ...req.body };

        // If a new image was uploaded, replace it
        if (req.file) {
            updates.image = getFileUrl(req.file);
        }

        const banner = await Banner.findByIdAndUpdate(
            req.params.id,
            updates,
            { new: true, runValidators: true }
        );

        if (!banner) return res.status(404).json({ success: false, message: 'Banner not found' });
        res.status(200).json({ success: true, data: banner });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
};

export const deleteBanner = async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ success: false, message: 'Banner not found' });
        }
        const deleted = await Banner.findByIdAndDelete(req.params.id);
        if (!deleted) return res.status(404).json({ success: false, message: 'Banner not found' });
        res.status(200).json({ success: true, message: 'Banner deleted successfully' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};
