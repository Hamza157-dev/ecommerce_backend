import { Order, validateOrder, validateOrderStatusUpdate } from '../models/order.model.js';
import { Product } from '../models/product.model.js';
import { ServiceError } from '../utils/service.error.js';
import { orderResponse, orderListResponse } from '../utils/order.response.js';
import {
    notifyOrderShipped,
    notifyOrderDelivered,
    notifyOrderCancelled,
} from './notification.services.js';

/** Restore stock for each item in an order (e.g. when cancelling a paid order). */
async function restoreStockForOrderItems(items) {
    for (const item of items) {
        await Product.findByIdAndUpdate(item.productId, {
            $inc: { stock: item.quantity },
        });
    }
}

/** Increment salesCount for each product in the order (e.g. when order is delivered). */
async function incrementSalesCountForOrderItems(items) {
    for (const item of items) {
        await Product.findByIdAndUpdate(item.productId, {
            $inc: { salesCount: item.quantity },
        });
    }
}

export async function getMyOrdersService(userId) {
    const orders = await Order.find({ userId }).sort({ createdAt: -1 });
    return orderListResponse(orders, 'Orders fetched successfully');
}

export async function getOrderByIdService(id, currentUser) {
    const order = await Order.findById(id);
    if (!order) throw new ServiceError('Order not found', 404);

    if (currentUser) {
        const isAdmin = currentUser.role === 'admin';
        const isOwner = order.userId.toString() === currentUser._id.toString();
        if (isAdmin || isOwner) {
            return orderResponse(order, 'Order fetched successfully');
        }
        if (currentUser.role === 'service_provider') {
            const products = await Product.find({ owner: currentUser._id }, { _id: 1 });
            const productIds = new Set(products.map((p) => p._id.toString()));
            const hasOwnedProduct = order.items.some((item) =>
                productIds.has(item.productId.toString())
            );
            if (hasOwnedProduct) {
                return orderResponse(order, 'Order fetched successfully');
            }
        }
        throw new ServiceError('Access denied', 403);
    }

    return orderResponse(order, 'Order fetched successfully');
}

export async function cancelMyOrderService(orderId, userId) {
    const order = await Order.findById(orderId);
    if (!order) throw new ServiceError('Order not found', 404);
    if (order.userId.toString() !== userId.toString()) {
        throw new ServiceError('You can only cancel your own orders', 403);
    }
    if (order.status === 'cancelled') {
        throw new ServiceError('Order is already cancelled', 400);
    }
    if (order.status === 'shipped' || order.status === 'delivered') {
        throw new ServiceError(
            'Cannot cancel order that has been shipped or delivered. Please contact support for refund/return.',
            400
        );
    }

    if (order.status === 'paid') {
        await restoreStockForOrderItems(order.items);
    }

    order.status = 'cancelled';
    await order.save();
    return orderResponse(order, 'Order cancelled successfully');
}

export async function getAllOrdersService() {
    const orders = await Order.find().sort({ createdAt: -1 });
    return orderListResponse(orders, 'Orders fetched successfully');
}

export async function getProviderOrdersService(userId) {
    const products = await Product.find({ owner: userId }, { _id: 1 });
    const productIds = products.map((p) => p._id);
    if (!productIds.length) {
        return orderListResponse([], 'Orders fetched successfully');
    }
    const orders = await Order.find({
        'items.productId': { $in: productIds },
    }).sort({ createdAt: -1 });
    return orderListResponse(orders, 'Orders fetched successfully');
}

export async function createOrderService(data) {
    const { error } = validateOrder(data);
    if (error) throw new ServiceError(error.details[0].message, 400);
    const order = await Order.create(data);
    return orderResponse(order, 'Order created successfully');
}

export async function updateOrderService(id, data) {
    const { error } = validateOrderStatusUpdate(data);
    if (error) throw new ServiceError(error.details[0].message, 400);

    const existingOrder = await Order.findById(id);
    if (!existingOrder) throw new ServiceError('Order not found', 404);

    const allowed = {
        status: data.status,
        trackingNumber: data.trackingNumber,
        orderNotes: data.orderNotes,
    };
    const order = await Order.findByIdAndUpdate(id, allowed, { new: true });

    if (data.status === 'cancelled' && existingOrder.status !== 'cancelled') {
        if (existingOrder.status === 'paid') {
            await restoreStockForOrderItems(order.items);
        }
        notifyOrderCancelled(order.userId, order._id).catch((err) =>
            console.error('[Notification] notifyOrderCancelled failed:', err.message)
        );
    }

    if (data.status === 'delivered' && existingOrder.status !== 'delivered') {
        await incrementSalesCountForOrderItems(order.items);
        notifyOrderDelivered(order.userId, order._id).catch((err) =>
            console.error('[Notification] notifyOrderDelivered failed:', err.message)
        );
    }

    if (data.status === 'shipped' && existingOrder.status !== 'shipped') {
        notifyOrderShipped(order.userId, order._id).catch((err) =>
            console.error('[Notification] notifyOrderShipped failed:', err.message)
        );
    }

    return orderResponse(order, 'Order updated successfully');
}

export async function deleteOrderService(id) {
    const order = await Order.findByIdAndDelete(id);
    if (!order) throw new ServiceError('Order not found', 404);
    return orderResponse(null, 'Order deleted successfully');
}
