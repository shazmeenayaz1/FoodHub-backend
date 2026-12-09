import mongoose from 'mongoose';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import { adjustOrderInventory } from '../config/orderInventory.js';
import { readMaintenance } from './maintenanceController.js';

const hasText = (value) => typeof value === 'string' && value.trim().length > 0;

export const createOrder = async (req, res) => {
  try {
    const {
      orderId,
      items,
      location,
      name,
      phone,
      street,
      city,
    } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'Cart is empty' });
    }

    if (orderId !== undefined && (!hasText(orderId) || orderId.length > 100)) {
      return res.status(400).json({ success: false, message: 'Invalid order reference.' });
    }

    if (location !== undefined) {
      const { latitude, longitude } = location ?? {};
      if (!Number.isFinite(latitude) || Math.abs(latitude) > 90 ||
          !Number.isFinite(longitude) || Math.abs(longitude) > 180) {
        return res.status(400).json({ success: false, message: 'Invalid delivery pin.' });
      }
    }
    if (!hasText(name) || !hasText(phone) || phone.trim().length < 7 ||
        (!location && (!hasText(street) || !hasText(city)))) {
      return res.status(400).json({ success: false, message: 'Enter valid shipping and contact details.' });
    }

    const requested = items.map((item) => ({
      id: item?.productId || item?._id,
      quantity: item?.quantity ?? 1,
    }));
    if (requested.some(({ id, quantity }) =>
      !mongoose.isObjectIdOrHexString(id) || !Number.isSafeInteger(quantity) || quantity < 1)) {
      return res.status(400).json({ success: false, message: 'One or more items are unavailable. Refresh your cart.' });
    }
    const result = await mongoose.connection.transaction(async (session) => {
      if (orderId) {
        const existing = await Order.findOne({ orderId, user: req.user._id }).session(session);
        if (existing) return { order: existing, created: false };
      }
      if (await readMaintenance(session)) {
        throw Object.assign(new Error('FoodHub is under maintenance. Please try again later.'), { status: 503 });
      }
      return createReservedOrder(req, requested, session);
    });
    return res.status(result.created ? 201 : 200).json({
      success: true,
      message: result.created ? 'Order placed successfully' : 'Order already exists',
      data: result.order,
    });
  } catch (error) {
    if (error.code === 11000 && req.body.orderId) {
      const existing = await Order.findOne({ orderId: req.body.orderId, user: req.user._id }).catch(() => null);
      if (existing) return res.json({ success: true, message: 'Order already exists', data: existing });
    }
    return res.status(error.status || 500).json({ success: false, message: error.message });
  }
};

async function createReservedOrder(req, requested, session) {
  const { orderId, expectedTotal, name, street, area, society, phone, city, state, zipCode, country, location } = req.body;
  const catalog = await Product.find({ _id: { $in: requested.map(({ id }) => id) } }).session(session);
  const byId = new Map(catalog.map((product) => [String(product._id), product]));
  const quantities = new Map();
  const orderItems = [];
  let subtotalCents = 0;
  let saleTotalCents = 0;
  for (const item of requested) {
    const id = String(item.id).toLowerCase();
    const { quantity } = item;
    const product = byId.get(id);
    const totalQuantity = (quantities.get(id) || 0) + quantity;
    if (!product || totalQuantity > product.stock) {
      throw Object.assign(new Error('One or more items are out of stock. Refresh your cart.'), { status: 409 });
    }
    quantities.set(id, totalQuantity);
    subtotalCents += Math.round(product.price * 100) * quantity;
    saleTotalCents += Math.round(product.salePrice * 100) * quantity;
    orderItems.push({
      productId: product._id,
      name: product.name,
      image: product.images[0] || '',
      price: product.salePrice,
      quantity,
    });
  }
  const subtotal = subtotalCents / 100;
  const deliveryFee = subtotal > 0 ? 200 : 0;
  const discount = (subtotalCents - saleTotalCents) / 100;
  const grandTotal = (saleTotalCents + deliveryFee * 100) / 100;
  if (expectedTotal !== undefined &&
    (typeof expectedTotal !== 'number' || Math.round(expectedTotal * 100) !== Math.round(grandTotal * 100))) {
    throw Object.assign(new Error('Prices changed. Review your updated total and try again.'), { status: 409 });
  }

  await adjustOrderInventory(quantities, true, session);
  const order = new Order({
    user: req.user._id,
    orderId: orderId || `SK${new mongoose.Types.ObjectId()}`,
    items: orderItems,
    subtotal,
    deliveryFee,
    discount,
    grandTotal,
    payment: 'Cash on Delivery',
    inventoryTracked: true,
    shipping: { name, street, area, society, phone, city, state, zipCode, country, location },
    status: 'Placed',
  });
  await order.save({ session });
  return { order, created: true };
}

export const getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: orders });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getOrderById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }
    const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }
    res.status(200).json({ success: true, data: order });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
