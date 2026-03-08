import Joi from 'joi';
import { stripe } from '../config/stripe.js';
import { Payment, validatePaymentRefund } from '../models/payment.model.js';
import { Order } from '../models/order.model.js';
import { ServiceError } from '../utils/service.error.js';

const validateIntentRequest = (data) => {
    const schema = Joi.object({
        orderId: Joi.string().hex().length(24).required(),
        currency: Joi.string().length(3).uppercase().optional(),
    });
    return schema.validate(data);
};

/**
 * Create a Stripe PaymentIntent for an order and store a pending Payment record.
 * Amount is taken from order.finalTotal (converted to cents).
 */
export async function createPaymentIntentService(userId, data) {
    const { error } = validateIntentRequest(data);
    if (error) throw new ServiceError(error.details[0].message, 400);

    const order = await Order.findById(data.orderId);
    if (!order) throw new ServiceError('Order not found', 404);
    if (order.userId.toString() !== userId.toString()) {
        throw new ServiceError('You can only create payment for your own order', 403);
    }
    if (order.status !== 'pending') {
        throw new ServiceError('Order is not pending payment', 400);
    }

    const amountCents = Math.round(Number(order.finalTotal) * 100);
    if (amountCents < 1) throw new ServiceError('Order total must be greater than zero', 400);

    const paymentIntent = await stripe.paymentIntents.create({
        amount: amountCents,
        currency: (data.currency || 'usd').toLowerCase(),
        metadata: {
            orderId: order._id.toString(),
            userId: userId.toString(),
        },
    });

    const payment = await Payment.create({
        userId,
        orderId: order._id,
        stripePaymentIntentId: paymentIntent.id,
        amount: amountCents,
        currency: (data.currency || 'usd').toUpperCase(),
        status: 'pending',
        paymentMethod: 'card',
        metadata: { orderId: order._id.toString(), userId: userId.toString() },
    });

    return {
        clientSecret: paymentIntent.client_secret,
        paymentId: payment._id.toString(),
        amount : amountCents,
        message: 'Payment intent created',
    };
}

/**
 * Handle Stripe webhook event. Call after signature verification.
 */
export async function handleStripeWebhookService(event) {
    if (event.type === 'payment_intent.succeeded') {
        const pi = event.data.object;
        const payment = await Payment.findOne({ stripePaymentIntentId: pi.id });
        if (!payment) return;
        if (payment.status === 'succeeded') return; // idempotent

        payment.status = 'succeeded';
        await payment.save();

        await Order.findByIdAndUpdate(payment.orderId, { status: 'paid' });
    }

    if (event.type === 'payment_intent.payment_failed') {
        const pi = event.data.object;
        const payment = await Payment.findOne({ stripePaymentIntentId: pi.id });
        if (!payment) return;
        payment.status = 'failed';
        await payment.save();
    }
}

/**
 * Refund a payment (admin). Full refund if amount not provided.
 */
export async function refundPaymentService(paymentId, data = {}) {
    const { error } = validatePaymentRefund(data);
    if (error) throw new ServiceError(error.details[0].message, 400);

    const payment = await Payment.findById(paymentId);
    if (!payment) throw new ServiceError('Payment not found', 404);
    if (!payment.stripePaymentIntentId) {
        throw new ServiceError('This payment cannot be refunded via Stripe', 400);
    }
    if (payment.status === 'refunded') {
        throw new ServiceError('Payment is already fully refunded', 400);
    }
    if (payment.status !== 'succeeded' && payment.status !== 'partially_refunded') {
        throw new ServiceError('Only succeeded or partially refunded payments can be refunded', 400);
    }

    const refundAmount = data.amount != null ? Number(data.amount) : payment.amount - payment.amountRefunded;
    if (refundAmount < 1) throw new ServiceError('Nothing left to refund', 400);
    if (payment.amountRefunded + refundAmount > payment.amount) {
        throw new ServiceError('Refund amount exceeds remaining amount', 400);
    }

    await stripe.refunds.create({
        payment_intent: payment.stripePaymentIntentId,
        amount: refundAmount,
        reason: data.reason || 'requested_by_customer',
    });

    payment.amountRefunded += refundAmount;
    payment.status = payment.amountRefunded >= payment.amount ? 'refunded' : 'partially_refunded';
    await payment.save();

    if (payment.status === 'refunded') {
        await Order.findByIdAndUpdate(payment.orderId, { status: 'cancelled' });
    }

    return {
        message: payment.status === 'refunded' ? 'Payment refunded' : 'Partial refund completed',
        amountRefunded: payment.amountRefunded,
        status: payment.status,
    };
}
