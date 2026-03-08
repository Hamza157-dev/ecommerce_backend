import { stripe, STRIPE_WEBHOOK_SECRET } from '../config/stripe.js';
import {
    createPaymentIntentService,
    handleStripeWebhookService,
    refundPaymentService,
} from '../services/payment.services.js';

export async function createPaymentIntent(req, res, next) {
    try {
        const result = await createPaymentIntentService(req.user._id, req.body);
        res.status(201).send(result);
    } catch (err) {
        next(err);
    }
}

export async function refundPayment(req, res, next) {
    try {
        const result = await refundPaymentService(req.params.paymentId, req.body);
        res.status(200).send(result);
    } catch (err) {
        next(err);
    }
}

/**
 * Stripe webhook handler. Must be used with express.raw({ type: 'application/json' })
 * so req.body is the raw Buffer for signature verification.
 */
export async function stripeWebhook(req, res) {
    const signature = req.headers['stripe-signature'];
    if (!STRIPE_WEBHOOK_SECRET || !signature) {
        return res.status(400).send('Webhook secret or signature missing');
    }
    let event;
    try {
        event = stripe.webhooks.constructEvent(req.body, signature, STRIPE_WEBHOOK_SECRET);
    } catch (err) {
        return res.status(400).send(`Webhook signature verification failed: ${err.message}`);
    }
    try {
        await handleStripeWebhookService(event);
    } catch (err) {
        console.error('[Payment] Webhook handler error:', err.message);
        return res.status(500).send('Webhook processing failed');
    }
    res.status(200).json({ received: true, type: event.type });
}
