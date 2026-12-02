import mongoose from 'mongoose';
import Order from '../models/Order.js';

const VALID_STATUSES = ['Placed', 'Preparing', 'Out for Delivery', 'Delivered', 'Cancelled'];

export const createOrder = async (req, res) => {
  try {
    const {
      orderId,
      items,
      subtotal,
      deliveryFee,
      discount,
      grandTotal,
      payment,
      name,
      street,
      phone,
      city,
      state,
      zipCode,
      country,
    } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'Cart is empty' });
    }

    if (orderId) {
      const existing = await Order.findOne({ orderId });
      if (existing) {
        return res.status(200).json({ success: true, message: 'Order already exists', data: existing });
      }
    }

    const order = await Order.create({
      user: req.user._id,
      orderId: orderId || `SK${Math.floor(10000 + Math.random() * 90000)}`,
      items: items.map((i) => ({
        productId: (i._id && mongoose.Types.ObjectId.isValid(i._id)) ? i._id : undefined,
        name: i.name || 'Item',
        image: i.image || '',
        price: i.price || 0,
        quantity: i.quantity || 1,
      })),
      subtotal: subtotal || 0,
      deliveryFee: deliveryFee || 0,
      discount: discount || 0,
      grandTotal: grandTotal || 0,
      payment: payment || 'Cash on Delivery',
      shipping: { name, street, phone, city, state, zipCode, country },
      status: 'Placed',
    });

    res.status(201).json({
      success: true,
      message: 'Order placed successfully',
      data: order,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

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

export const updateOrderStatus = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }
    const { status } = req.body;

    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }

    const order = await Order.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { status },
      { new: true }
    );

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    res.status(200).json({
      success: true,
      message: 'Order status updated',
      data: order,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
