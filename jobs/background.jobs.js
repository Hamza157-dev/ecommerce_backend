import { Order } from '../models/order.model.js';
import { Cart } from '../models/cart.model.js';
import { notifyOrderCancelled } from '../services/notification.services.js';

const MINUTE = 60 * 1000;

async function runCancelUnpaidOrdersJob() {
  const maxAgeMinutes = Number(process.env.ORDER_AUTO_CANCEL_MINUTES || 30);
  const cutoff = new Date(Date.now() - maxAgeMinutes * MINUTE);

  const pendingOrders = await Order.find({
    status: 'pending',
    createdAt: { $lt: cutoff },
  });

  for (const order of pendingOrders) {
    order.status = 'cancelled';
    await order.save();
    await notifyOrderCancelled(order.userId, order._id, {
      reason: 'auto_cancel_unpaid',
    });
  }
}

async function runCleanupAbandonedCartsJob() {
  const maxAgeMinutes = Number(process.env.CART_ABANDON_MINUTES || 24 * 60);
  const cutoff = new Date(Date.now() - maxAgeMinutes * MINUTE);

  const carts = await Cart.find({
    status: 'active',
    updatedAt: { $lt: cutoff },
  });

  for (const cart of carts) {
    cart.status = 'abandoned';
    cart.items = [];
    await cart.save();
  }
}

export function startBackgroundJobs() {
  setInterval(runCancelUnpaidOrdersJob, 15 * MINUTE);
  setInterval(runCleanupAbandonedCartsJob, 30 * MINUTE);
}
