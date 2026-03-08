# Invoice Feature

This document explains how the **PDF invoice generation** feature works, which files were created or modified, and how to use it.

---

## Overview

Authenticated users can download a PDF invoice for any of their **delivered** orders. The PDF is generated server-side using **Puppeteer** (headless Chrome) — an HTML template is built from the order and user data, then rendered to a PDF buffer and streamed back to the client.

---

## Files Changed / Created

| File | Action | Purpose |
| ---- | ------ | ------- |
| `services/external_services/invoice.service.js` | **Created** | Core invoice logic: HTML template, PDF generation via Puppeteer, and the main service function. |
| `controllers/order.controller.js` | **Modified** | Added the `getOrderInvoice` controller that calls the invoice service and sends the PDF response. |
| `routes/order.routes.js` | **Modified** | Added the `GET /:orderId/invoice` route (auth required). |
| `package.json` / `package-lock.json` | **Modified** | Added `puppeteer-core` as a dependency. |

---

## API Endpoint

| Method | Path | Auth | Description |
| ------ | ---- | ---- | ----------- |
| GET | `/api/orders/:orderId/invoice` | Yes | Download PDF invoice for a delivered order. |

### Success Response

- **Status:** `200 OK`
- **Headers:**
  - `Content-Type: application/pdf`
  - `Content-Disposition: attachment; filename="invoice-<orderId>.pdf"`
- **Body:** Raw PDF binary buffer.

### Error Responses

| Status | Condition |
| ------ | --------- |
| `404` | Order not found. |
| `403` | Authenticated user is not the order owner. |
| `400` | Order status is not `delivered`. |

---

## How It Works (Step by Step)

### 1. Route & Controller

When a `GET /api/orders/:orderId/invoice` request arrives:

1. The `auth` middleware verifies the JWT and attaches `req.user`.
2. The `getOrderInvoice` controller extracts `req.params.orderId` and `req.user._id`.
3. It calls `getOrderInvoicePdfService(orderId, userId)` from the invoice service.
4. The returned PDF buffer is sent with the appropriate `Content-Type` and `Content-Disposition` headers.

### 2. Service — `getOrderInvoicePdfService`

Located in `services/external_services/invoice.service.js`:

1. **Fetch the order** from MongoDB by `orderId`.
2. **Ownership check** — the order's `userId` must match the authenticated user's ID, otherwise a `403` is thrown.
3. **Status check** — the order must have status `delivered`, otherwise a `400` is thrown.
4. **Fetch the user** (name and email only) for the billing section.
5. **Build the HTML** using `buildInvoiceHtml(order, user)`.
6. **Generate the PDF** using `generatePdfFromHtml(html)` (Puppeteer).
7. Return the raw PDF `Buffer`.

### 3. HTML Template — `buildInvoiceHtml`

Generates a clean, table-based HTML invoice containing:

- **Header:** Invoice number (order ID), date, payment method, tracking number.
- **Billing & shipping info:** User name, email, shipping address.
- **Items table:** Product name, quantity, unit price, line total.
- **Totals section:** Subtotal, shipping, tax, discount, and final total.
- **Footer:** Thank-you message.

All user-supplied text is escaped via `escapeHtml()` to prevent XSS.

### 4. PDF Generation — `generatePdfFromHtml`

Uses `puppeteer-core` to:

1. Launch a headless Chrome instance (using the path from `PUPPETEER_EXECUTABLE_PATH` env var).
2. Set the HTML content on a new page.
3. Call `page.pdf()` with A4 format and small margins.
4. Close the browser and return the buffer.

---

## Helper Functions

| Function | Description |
| -------- | ----------- |
| `formatDate(date)` | Formats a date as `DD Mon YYYY` (e.g. `13 Feb 2026`). |
| `formatCurrency(amount)` | Formats a number to 2 decimal places (e.g. `23.99`). Supports cents-based pricing via `PRICE_IN_CENTS` env var. |
| `toDisplayAmount(amount)` | Divides by 100 when `PRICE_IN_CENTS` is enabled. |
| `escapeHtml(text)` | Escapes `&`, `<`, `>`, `"`, `'` to prevent HTML injection. |

---

## Environment Variables

| Variable | Required | Description |
| -------- | -------- | ----------- |
| `PUPPETEER_EXECUTABLE_PATH` | Yes (for `puppeteer-core`) | Absolute path to Chrome/Chromium binary (e.g. `/usr/bin/google-chrome`). |
| `PRICE_IN_CENTS` | No | Set to `true` or `1` if prices are stored in cents (e.g. `2399` = `$23.99`). Defaults to `false`. |

---

## Why `puppeteer-core`?

The project uses `puppeteer-core` instead of `puppeteer` to avoid bundling a 300+ MB Chromium download. This keeps the dependency lightweight, but requires a system-installed Chrome/Chromium whose path is provided via `PUPPETEER_EXECUTABLE_PATH`.

---

## Example Usage

```bash
curl -X GET http://localhost:5000/api/orders/665abc123def456/invoice \
  -H "Authorization: Bearer <accessToken>" \
  --output invoice.pdf
```

This downloads the PDF and saves it as `invoice.pdf`.
