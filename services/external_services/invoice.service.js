import puppeteer from 'puppeteer';
import { Order } from '../../models/order.model.js';
import { User } from '../../models/user.model.js';
import { ServiceError } from '../../utils/service.error.js';

const PAYMENT_METHOD_LABELS = {
    cash_on_delivery: 'Cash on Delivery',
    credit_card: 'Credit Card',
    paypal: 'PayPal',
};

function formatDate(date) {
    if (!date) return '—';
    const d = new Date(date);
    return d.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });
}

// Set PRICE_IN_CENTS=true in .env if order/product prices are stored in cents (e.g. 2399 = $23.99)
const PRICE_IN_CENTS = process.env.PRICE_IN_CENTS === 'true' || process.env.PRICE_IN_CENTS === '1';

function toDisplayAmount(amount) {
    const n = Number(amount) || 0;
    return PRICE_IN_CENTS ? n / 100 : n;
}

function formatCurrency(amount) {
    return toDisplayAmount(amount).toFixed(2);
}

/**
 * Builds the invoice HTML from order and user data.
 * Uses table-based layout for reliable PDF rendering.
 */
function buildInvoiceHtml(order, user) {
    const orderId = order._id.toString();
    const date = formatDate(order.createdAt);
    const paymentMethod = PAYMENT_METHOD_LABELS[order.paymentMethod] || order.paymentMethod;
    const shippingAddress = order.shippingAddress || '—';
    const trackingNumber = order.trackingNumber || '—';

    const rows = order.items
        .map(
            (item) => `
    <tr>
      <td style="padding: 8px; border-bottom: 1px solid #eee;">${escapeHtml(item.productSnapshot?.name || 'Product')}</td>
      <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: center;">${item.quantity}</td>
      <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right;">$${formatCurrency(item.priceAtPurchase)}</td>
      <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right;">$${formatCurrency(item.quantity * item.priceAtPurchase)}</td>
    </tr>`
        )
        .join('');

    const subtotal = order.totalPrice ?? 0;
    const shipping = order.shippingPrice ?? 0;
    const tax = order.tax ?? 0;
    const discount = order.discount ?? 0;
    const finalTotal = order.finalTotal ?? 0;

    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Invoice #${escapeHtml(orderId)}</title>
  <style>
    body { font-family: Arial, sans-serif; font-size: 14px; color: #333; line-height: 1.5; padding: 24px; }
    h1 { font-size: 22px; margin: 0 0 24px 0; color: #111; }
    .meta { margin-bottom: 24px; color: #666; }
    table { width: 100%; border-collapse: collapse; margin: 16px 0; }
    th { text-align: left; padding: 8px; border-bottom: 2px solid #333; }
    .totals { margin-top: 24px; max-width: 280px; margin-left: auto; }
    .totals tr { border-bottom: 1px solid #eee; }
    .totals td { padding: 6px 0; }
    .totals .final { font-weight: bold; font-size: 16px; border-top: 2px solid #333; padding-top: 8px; margin-top: 4px; }
    .footer { margin-top: 32px; font-size: 12px; color: #888; }
  </style>
</head>
<body>
  <h1>Invoice</h1>
  <div class="meta">
    <strong>Invoice #</strong> ${escapeHtml(orderId)}<br>
    <strong>Date</strong> ${date}<br>
    <strong>Payment</strong> ${paymentMethod}<br>
    ${trackingNumber !== '—' ? `<strong>Tracking</strong> ${escapeHtml(trackingNumber)}<br>` : ''}
  </div>
  <div class="meta">
    <strong>Bill to</strong><br>
    ${escapeHtml(user?.name || 'Customer')}<br>
    ${escapeHtml(user?.email || '')}<br>
    <strong>Ship to</strong><br>
    ${escapeHtml(shippingAddress)}
  </div>
  <table>
    <thead>
      <tr>
        <th>Item</th>
        <th style="text-align: center;">Qty</th>
        <th style="text-align: right;">Unit Price</th>
        <th style="text-align: right;">Total</th>
      </tr>
    </thead>
    <tbody>${rows}
    </tbody>
  </table>
  <table class="totals">
    <tr><td>Subtotal</td><td style="text-align: right;">$${formatCurrency(subtotal)}</td></tr>
    ${shipping > 0 ? `<tr><td>Shipping</td><td style="text-align: right;">$${formatCurrency(shipping)}</td></tr>` : ''}
    ${tax > 0 ? `<tr><td>Tax</td><td style="text-align: right;">$${formatCurrency(tax)}</td></tr>` : ''}
    ${discount > 0 ? `<tr><td>Discount</td><td style="text-align: right;">-$${formatCurrency(discount)}</td></tr>` : ''}
    <tr class="final"><td>Total</td><td style="text-align: right;">$${formatCurrency(finalTotal)}</td></tr>
  </table>
  <div class="footer">Thank you for your order. This invoice was generated for a delivered order.</div>
</body>
</html>`;
}

function escapeHtml(text) {
    if (text == null) return '';
    const s = String(text);
    return s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/**
 * Generates a PDF buffer from HTML using Puppeteer.
 */
async function generatePdfFromHtml(html) {
    let browser = null;
    try {
        browser = await puppeteer.launch({
            headless: true,
            args: ['--no-sandbox', '--disable-setuid-sandbox'],
        });
        const page = await browser.newPage();
        await page.setContent(html, { waitUntil: 'networkidle0' });
        const pdfBuffer = await page.pdf({
            format: 'A4',
            printBackground: true,
            margin: { top: '20px', right: '20px', bottom: '20px', left: '20px' },
        });
        return pdfBuffer;
    } finally {
        if (browser) await browser.close();
    }
}

/**
 * Returns PDF buffer for the given order invoice.
 * - Order must exist, belong to userId, and have status 'delivered'.
 * @param {string} orderId - Order ID
 * @param {string} userId - Authenticated user ID (must be order owner)
 * @returns {Promise<Buffer>} PDF buffer
 * @throws {ServiceError} 404 order not found, 403 not owner, 400 not delivered
 */
export async function getOrderInvoicePdfService(orderId, userId) {
    const order = await Order.findById(orderId);
    if (!order) throw new ServiceError('Order not found', 404);

    if (order.userId.toString() !== userId.toString()) {
        throw new ServiceError('Access denied', 403);
    }

    if (order.status !== 'delivered') {
        throw new ServiceError(
            'Invoice is only available for delivered orders. Current status: ' + order.status,
            400
        );
    }

    const user = await User.findById(order.userId).select('name email').lean();
    const html = buildInvoiceHtml(order, user || {});
    const pdfBuffer = await generatePdfFromHtml(html);
    return pdfBuffer;
}
