import mongoose from 'mongoose';
import { adjustOrderInventory } from '../config/orderInventory.js';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import User from '../models/User.js';
import { sendOrderStatusEmail } from '../config/email.js';

const VALID_STATUSES = ['Placed', 'Preparing', 'Out for Delivery', 'Delivered', 'Cancelled'];

export const getAdminStats = async (req, res) => {
  try {
    const totalProducts = await Product.countDocuments();
    const totalOrders = await Order.countDocuments();
    const totalClients = await User.countDocuments();

    // Calculate total revenue and per-product sales from all orders
    const orders = await Order.find().lean();
    const totalRevenue = orders.reduce((sum, o) => sum + (o.grandTotal || 0), 0);
    const salesByProduct = new Map();
    const totalSalesQuantity = orders.reduce((sum, o) => {
      return (
        sum +
        (o.items
          ? o.items.reduce((iSum, item) => {
              const qty = item.quantity || 1;
              if (item.productId) {
                const pid = String(item.productId);
                salesByProduct.set(pid, (salesByProduct.get(pid) || 0) + qty);
              }
              return iSum + qty;
            }, 0)
          : 0)
      );
    }, 0);

    const averageSales = totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0;

    // Get top products sorted by real order sales, then stock/recency
    const products = await Product.find().populate('category', 'name').lean();
    const sortedProducts = [...products]
      .sort((a, b) => (salesByProduct.get(String(b._id)) || 0) - (salesByProduct.get(String(a._id)) || 0))
      .slice(0, 6);

    const trendingItems = sortedProducts.map((p) => {
      const realSales = salesByProduct.get(String(p._id)) || 0;
      return {
        _id: p._id,
        name: p.name,
        brand: p.category?.name || 'FoodHub',
        image: p.images && p.images.length > 0 ? p.images[0] : '',
        sales: realSales,
        growth: realSales > 0 ? `${realSales} sold` : `Stock: ${p.stock ?? 0}`,
        isPositive: realSales > 0 || (p.stock ?? 0) > 0,
      };
    });

    // Get recent orders list
    const recentOrders = await Order.find()
      .sort({ createdAt: -1 })
      .limit(10)
      .populate('user', 'name email image')
      .lean();

    // Standard fallback chart data if DB is small
    const revenueChart = {
      Weekly: [
        { label: 'S', pink: 15, dark: 10 },
        { label: 'M', pink: 25, dark: 18 },
        { label: 'T', pink: 48, dark: 28 },
        { label: 'W', pink: 32, dark: 20 },
        { label: 'T', pink: 56, dark: 38 },
        { label: 'F', pink: 20, dark: 12 },
        { label: 'S', pink: 24, dark: 14 },
      ],
      Monthly: [
        { label: 'W1', pink: 120, dark: 90 },
        { label: 'W2', pink: 180, dark: 130 },
        { label: 'W3', pink: 240, dark: 170 },
        { label: 'W4', pink: 310, dark: 210 },
      ],
      Today: [
        { label: '9AM', pink: 12, dark: 8 },
        { label: '12PM', pink: 35, dark: 22 },
        { label: '3PM', pink: 68, dark: 45 },
        { label: '6PM', pink: 90, dark: 60 },
        { label: '9PM', pink: 40, dark: 25 },
      ]
    };

    const ordersChart = {
      Weekly: [
        { label: 'Aug 28', black: 40, pink: 25 },
        { label: 'Aug 29', black: 17, pink: 28 },
        { label: 'Aug 30', black: 20, pink: 38 },
        { label: 'Aug 31', black: 60, pink: 45 },
      ],
      Monthly: [
        { label: 'Week 1', black: 120, pink: 95 },
        { label: 'Week 2', black: 210, pink: 160 },
        { label: 'Week 3', black: 180, pink: 140 },
        { label: 'Week 4', black: 290, pink: 220 },
      ],
      Today: [
        { label: 'Morning', black: 25, pink: 15 },
        { label: 'Afternoon', black: 55, pink: 40 },
        { label: 'Evening', black: 80, pink: 65 },
      ]
    };

    res.status(200).json({
      success: true,
      data: {
        totalProducts,
        totalOrders,
        totalClients,
        totalRevenue,
        totalSales: totalSalesQuantity,
        averageSales,
        trendingItems,
        recentOrders,
        revenueChart,
        ordersChart,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getAdminOrders = async (req, res) => {
  try {
    const orders = await Order.find()
      .sort({ createdAt: -1 })
      .populate('user', 'name email phone image')
      .lean();
    res.status(200).json({ success: true, data: orders });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const updateOrderStatusAdmin = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }
    const { status } = req.body;
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }
    const { order, changed } = await mongoose.connection.transaction(async (session) => {
      const order = await Order.findById(req.params.id).session(session);
      if (!order || order.status === status) return { order, changed: false };

      const wasCancelled = order.status === 'Cancelled';
      const isCancelled = status === 'Cancelled';
      if (order.inventoryTracked && wasCancelled !== isCancelled) {
        const quantities = new Map();
        for (const { productId, quantity } of order.items) {
          if (productId) {
            const id = String(productId);
            quantities.set(id, (quantities.get(id) ?? 0) + quantity);
          }
        }
        await adjustOrderInventory(quantities, wasCancelled, session);
      }
      order.status = status;
      await order.save({ session });
      return { order, changed: true };
    });
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });
    if (!changed) {
      return res.json({ success: true, message: 'Status is already up to date', data: order });
    }
    let emailSent = false;
    try {
      const customer = await User.findById(order.user).select('email').lean();
      if (customer?.email) {
        await sendOrderStatusEmail(customer.email, order.orderId, status);
        emailSent = true;
      }
    } catch (error) {
      console.error('Order status email failed:', error.message);
    }
    res.json({ success: true, message: 'Status updated', data: { ...order.toObject(), emailSent } });
  } catch (error) {
    res.status(error.status || 500).json({ success: false, message: error.message });
  }
};
