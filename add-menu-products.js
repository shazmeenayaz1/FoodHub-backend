import 'dotenv/config';
import { access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { v2 as cloudinary } from 'cloudinary';
import menu from './catalog-menu.js';
import Category from './models/Category.js';
import Product from './models/Product.js';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_NAME,
  api_key: process.env.CLOUDINARY_KEY,
  api_secret: process.env.CLOUDINARY_SECRET,
  secure: true,
});

const slug = (name) => name.normalize('NFD').replace(/\p{Diacritic}/gu, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const addMenu = async () => {
  await mongoose.connect(process.env.DATABASE, { serverSelectionTimeoutMS: 10_000 });
  const categories = await Category.find().lean();
  const additions = [];
  for (const [categoryName, items] of Object.entries(menu)) {
    const category = categories.find(({ name }) => name === categoryName)
      ?? categories.find(({ name }) => categoryName === 'Pizza' && name === 'Pizzas');
    if (!category) throw new Error(`Category is missing: ${categoryName}`);

    const existing = await Product.find({ category: category._id }, 'name').lean();
    const existingNames = new Set(existing.map(({ name }) => name.trim().toLowerCase()));
    const missing = items.filter(([name]) => !existingNames.has(name.toLowerCase()));
    for (const [name, price, description] of missing.slice(0, Math.max(0, 10 - existing.length))) {
      const id = slug(name);
      const file = fileURLToPath(new URL(`./public/images/menu/${id}.jpg`, import.meta.url));
      await access(file);
      additions.push({ id, file, name, price, description, category: category._id });
    }
  }

  let inserted = 0;
  for (let index = 0; index < additions.length; index += 6) {
    const results = await Promise.allSettled(additions.slice(index, index + 6).map(async (item) => {
      const { id, file, ...product } = item;
      const image = await cloudinary.uploader.upload(file, {
        public_id: `foodhub/menu/${id}`,
        overwrite: false,
      });
      const result = await Product.updateOne(
        { category: product.category, name: product.name },
        { $setOnInsert: { ...product, images: [image.secure_url], stock: 30 } },
        { upsert: true },
      );
      return result.upsertedCount;
    }));
    for (const result of results) {
      if (result.status === 'rejected') console.error(result.reason.message ?? result.reason);
      else inserted += result.value;
    }
    if (results.some((result) => result.status === 'rejected')) {
      throw new Error(`Added ${inserted} products before an error. Run again to continue.`);
    }
  }
  console.log(`Added ${inserted} menu products.`);
};

try {
  await addMenu();
} catch (error) {
  console.error('Menu update failed:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
