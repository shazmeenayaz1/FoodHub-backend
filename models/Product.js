import mongoose from 'mongoose';

const productSchema = new mongoose.Schema({
    name: { type: String, required: true },
    description: { type: String, required: true },
    price: { type: Number, required: true },
    discountPercent: { type: Number, min: 0, max: 100, default: 0 },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
    images: [{ type: String }], // Array for multiple product images
    stock: { type: Number, default: 0, min: 0, validate: Number.isSafeInteger }
}, { timestamps: true, toJSON: { virtuals: true } });

productSchema.virtual('salePrice').get(function () {
    return Math.round(this.price * (100 - (this.discountPercent || 0))) / 100;
});

export default mongoose.model('Product', productSchema);
