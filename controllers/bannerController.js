import Banner from '../models/Banner.js';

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
            bannerData.image = req.file.path;
        }

        const banner = await Banner.create(bannerData);
        res.status(201).json({ success: true, data: banner });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

export const updateBanner = async (req, res) => {
    try {
        const updates = { ...req.body };

        // If a new image was uploaded, replace it
        if (req.file) {
            updates.image = req.file.path;
        }

        const banner = await Banner.findByIdAndUpdate(
            req.params.id,
            updates,
            { new: true, runValidators: true }
        );

        if (!banner) return res.status(404).json({ success: false, message: 'Banner not found' });
        res.status(200).json({ success: true, data: banner });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

export const deleteBanner = async (req, res) => {
    try {
        await Banner.findByIdAndDelete(req.params.id);
        res.status(200).json({ success: true, message: 'Banner deleted successfully' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};
