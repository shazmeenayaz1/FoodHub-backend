import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Category from './models/Category.js';
import Product from './models/Product.js';
import Banner from './models/Banner.js';
import User from './models/User.js';
import bcrypt from 'bcryptjs';

dotenv.config();

// High Quality Skincare Unsplash HD Images (w=1600 for crisp high-DPI display)
const U = (id, q = 100) => `https://images.unsplash.com/photo-${id}?w=1600&auto=format&fit=crop&q=${q}`;

const categoriesData = [
  { name: 'Burgers',           description: 'Juicy patties, fresh buns, loaded with toppings.',       image: U('1568901346375-23c9450c58cd') },
  { name: 'Pizzas',            description: 'Hand-tossed crust, rich cheese, bold toppings.',         image: U('1513104890138-7c749659a591') },
  { name: 'Sandwiches',        description: 'Toasted, stuffed, and oh-so satisfying.',                image: U('1528735602780-2552fd46c7af') },
  { name: 'Tacos',             description: 'Crispy shells, zesty fillings, fresh salsa.',            image: U('1551504734-5ee1c4a1479b') },
  { name: 'Fries & Sides',     description: 'Golden, crispy, and seasoned to perfection.',            image: U('1573080496219-bb080dd4f877') },
  { name: 'Fried Chicken',     description: 'Crispy outside, tender and juicy inside.',               image: U('1626645738196-c2a7c87a8f58') },
  { name: 'Pasta',             description: 'Creamy sauces tossed with perfectly cooked pasta.',      image: U('1563379926898-05f4575a45d8') },
  { name: 'Shakes & Desserts', description: 'Thick shakes, brownies, and sweet treats.',              image: U('1572490122747-3968b75cc699') },
  { name: 'Grills & BBQ',      description: 'Smoky, charred, and finger-licking good.',               image: U('1544025162-d76694265947') },
  { name: 'Salads & Bowls',    description: 'Fresh, light, and packed with flavor.',                  image: U('1546069901-ba9599a7e63c') }
];

const productsData = [
  {
    name: 'Classic Cheeseburger',
    description: 'A juicy beef patty, melted cheddar, crisp lettuce, and house sauce on a toasted brioche bun.',
    price: 350, categoryName: 'Burgers',
    images: [U('1550547660-d9450f859349')], stock: 50
  },
  {
    name: 'Double Smash Burger',
    description: 'Two smashed patties with double cheese, caramelized onions, and smoky sauce.',
    price: 550, categoryName: 'Burgers',
    images: [U('1561758033-d89a9ad46330')], stock: 40
  },
  {
    name: 'BBQ Ranch Burger',
    description: 'Flame-grilled patty topped with BBQ sauce, crispy onions, and creamy ranch.',
    price: 480, categoryName: 'Burgers',
    images: [U('1553979459-d2229ba7433b')], stock: 35
  },
  {
    name: 'Zinger Meal (Burger + Fries)',
    description: 'Crispy chicken fillet burger served with golden fries and a tangy dip.',
    price: 620, categoryName: 'Burgers',
    images: [U('1594212699903-ec8a3eca50f5')], stock: 45
  },
  {
    name: 'Pepperoni Pizza (Large)',
    description: 'Loaded with double pepperoni, mozzarella, and oregano on a hand-tossed crust.',
    price: 900, categoryName: 'Pizzas',
    images: [U('1565299624946-b28f40a0ae38')], stock: 25
  },
  {
    name: 'Margherita Pizza',
    description: 'Classic tomato sauce, fresh mozzarella, and basil on a wood-fired base.',
    price: 650, categoryName: 'Pizzas',
    images: [U('1604382354936-07c5d9983bd3')], stock: 30
  },
  {
    name: 'Cheese Lovers Pizza',
    description: 'A four-cheese blend with extra cheese pull and a garlic butter crust.',
    price: 850, categoryName: 'Pizzas',
    images: [U('1628840042765-356cda07504e')], stock: 22
  },
  {
    name: 'Grilled Chicken Sandwich',
    description: 'Marinated grilled chicken, fresh veggies, and garlic mayo in a toasted ciabatta.',
    price: 420, categoryName: 'Sandwiches',
    images: [U('1528735602780-2552fd46c7af')], stock: 40
  },
  {
    name: 'Crunchy Chicken Tacos (2 pcs)',
    description: 'Crispy taco shells filled with spiced chicken, lettuce, and pico de gallo.',
    price: 380, categoryName: 'Tacos',
    images: [U('1613514785940-daed07799d9b')], stock: 35
  },
  {
    name: 'Golden French Fries (Large)',
    description: 'Crispy golden fries sprinkled with our signature seasoning, served with a dip.',
    price: 200, categoryName: 'Fries & Sides',
    images: [U('1573080496219-bb080dd4f877')], stock: 100
  },
  {
    name: 'Crispy Fried Chicken Bucket',
    description: '8 pieces of golden, crunchy fried chicken with a smoky spice blend.',
    price: 1200, categoryName: 'Fried Chicken',
    images: [U('1626645738196-c2a7c87a8f58')], stock: 18
  },
  {
    name: 'Creamy Alfredo Pasta',
    description: 'Fettuccine tossed in a rich, creamy parmesan sauce with grilled herbs.',
    price: 550, categoryName: 'Pasta',
    images: [U('1563379926898-05f4575a45d8')], stock: 28
  },
  {
    name: 'Chocolate Fudge Shake',
    description: 'Thick chocolate shake blended with fudge and topped with whipped cream.',
    price: 350, categoryName: 'Shakes & Desserts',
    images: [U('1551024506-0bccd828d307')], stock: 60
  },
  {
    name: 'Smoky BBQ Ribs Platter',
    description: 'Slow-cooked ribs glazed in smoky BBQ sauce, served with slaw and fries.',
    price: 1100, categoryName: 'Grills & BBQ',
    images: [U('1544025162-d76694265947')], stock: 15
  },
  {
    name: 'Garden Fresh Bowl',
    description: 'A colorful mix of greens, cherry tomatoes, avocado, and a zesty lemon dressing.',
    price: 450, categoryName: 'Salads & Bowls',
    images: [U('1546069901-ba9599a7e63c')], stock: 40
  }
];

const bannersData = [
  {
    title: 'Taste the Feast — Gourmet Burgers',
    image: U('1550547660-d9450f859349'),
    link: '/'
  },
  {
    title: 'Oven-Fresh Pizza, Hot & Ready',
    image: U('1513104890138-7c749659a591'),
    link: '/'
  },
  {
    title: 'Cheat Day Combo — Burger + Fries + Shake',
    image: U('1568901346375-23c9450c58cd'),
    link: '/'
  }
];

const seedDB = async () => {
  try {
    await mongoose.connect(process.env.DATABASE);
    console.log('MongoDB Connected');

    await Banner.deleteMany();
    await Category.deleteMany();
    await Product.deleteMany();

    console.log('Inserting Banners...');
    await Banner.insertMany(bannersData);

    console.log('Inserting Categories...');
    const insertedCategories = await Category.insertMany(categoriesData);

    const categoryMap = {};
    insertedCategories.forEach(cat => { categoryMap[cat.name] = cat._id; });

    console.log('Inserting Products...');
    const productsToInsert = productsData.map(p => ({
      name: p.name,
      description: p.description,
      price: p.price,
      images: p.images,
      stock: p.stock,
      category: categoryMap[p.categoryName]
    }));

    await Product.insertMany(productsToInsert);

    // Seed Admin User
    const adminEmail = 'shazmeenayaz1@gmail.com';
    const adminPassword = 'shazmeen12';
    const hashed = await bcrypt.hash(adminPassword, 10);

    const adminUser = await User.findOne({ email: adminEmail });
    if (!adminUser) {
      console.log(`Seeding Admin User (${adminEmail})...`);
      await User.create({
        name: 'Shazmeen Ayaz',
        email: adminEmail,
        password: hashed,
        role: 'admin',
        verified: true,
        phone: '+92 300 1234567',
        image: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=500&auto=format&fit=crop&q=80',
      });
      console.log(`✅ Admin user created (${adminEmail} / ${adminPassword})`);
    } else {
      adminUser.password = hashed;
      adminUser.role = 'admin';
      adminUser.verified = true;
      await adminUser.save();
      console.log(`✅ Admin user updated (${adminEmail} / ${adminPassword})`);
    }

    console.log(`✅ Done! ${bannersData.length} banners + ${insertedCategories.length} categories + ${productsToInsert.length} products seeded.`);
    process.exit(0);
  } catch (error) {
    console.error('Error seeding database:', error);
    process.exit(1);
  }
};

seedDB();
