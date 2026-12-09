import mongoose from 'mongoose';
import Product from '../models/Product.js';

const getFileUrl = (file) => file?.path || file?.secure_url || file?.url || '';

export const getProducts = async (req, res) => {
    try {
        const products = await Product.find().populate('category', 'name');
        res.status(200).json({ success: true, data: products });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

export const getProductById = async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ success: false, message: 'Product not found' });
        }
        const product = await Product.findById(req.params.id).populate('category', 'name');
        if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
        res.status(200).json({ success: true, data: product });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

export const createProduct = async (req, res) => {
    try {
        const { name, description, category, price, stock, images } = req.body;
        const productData = { name, description, category, price, stock, images };

        if (productData.price !== undefined) productData.price = Number(productData.price);
        if (productData.stock !== undefined) productData.stock = Number(productData.stock);

        // If multiple images were uploaded, store their Cloudinary URLs
        if (req.files && req.files.length > 0) {
            productData.images = req.files.map(getFileUrl).filter(Boolean);
        }

        const created = await Product.create(productData);
        const product = await Product.findById(created._id).populate('category', 'name');
        res.status(201).json({ success: true, data: product });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
};

export const updateProduct = async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ success: false, message: 'Product not found' });
        }
        const { name, description, category, price, stock, images, expectedStock } = req.body;
        const updates = { name, description, category, price, stock, images };

        if (updates.price !== undefined) updates.price = Number(updates.price);
        if (updates.stock !== undefined) updates.stock = Number(updates.stock);

        // If new images were uploaded, replace the images array
        if (req.files && req.files.length > 0) {
            updates.images = req.files.map(getFileUrl).filter(Boolean);
        }

        const filter = { _id: req.params.id };
        if (stock !== undefined && expectedStock !== undefined) filter.stock = Number(expectedStock);
        const product = await Product.findOneAndUpdate(
            filter,
            updates,
            { new: true, runValidators: true }
        ).populate('category', 'name');

        if (!product) {
            if (filter.stock !== undefined && await Product.exists({ _id: req.params.id })) {
                return res.status(409).json({ success: false, message: 'Stock changed while editing. Reopen the product to use the latest quantity.' });
            }
            return res.status(404).json({ success: false, message: 'Product not found' });
        }
        res.status(200).json({ success: true, data: product });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
};

export const updateDiscount = async (req, res) => {
    try {
        const { scope, productIds, percent } = req.body;
        if (!Number.isInteger(percent) || percent < 0 || percent > 100) {
            return res.status(400).json({ success: false, message: 'Enter a whole percentage from 0 to 100.' });
        }
        if (scope !== 'all' && (scope !== 'selected' || !Array.isArray(productIds)
            || productIds.length === 0 || productIds.some((id) => !mongoose.isObjectIdOrHexString(id)))) {
            return res.status(400).json({ success: false, message: 'Choose all products or select products.' });
        }
        const filter = scope === 'all' ? {} : { _id: { $in: productIds } };
        const result = await Product.updateMany(filter, { $set: { discountPercent: percent } });
        return res.json({ success: true, data: { matched: result.matchedCount } });
    } catch (error) {
        console.error('Discount update failed:', error.message);
        return res.status(500).json({ success: false, message: 'Could not update product discounts.' });
    }
};

export const deleteProduct = async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ success: false, message: 'Product not found' });
        }
        const deleted = await Product.findByIdAndDelete(req.params.id);
        if (!deleted) return res.status(404).json({ success: false, message: 'Product not found' });
        res.status(200).json({ success: true, message: 'Product deleted successfully' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};
