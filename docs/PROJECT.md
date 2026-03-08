# Practice Commerce — Project Documentation

A full-stack e-commerce backend built with **Node.js**, **Express**, and **MongoDB**. It provides REST APIs for products, cart, orders, payments (Stripe), user auth, reviews, favorites, push notifications (Firebase FCM), and admin dashboards.

---

## Tech Stack

| Layer      | Technology                            |
| ---------- | ------------------------------------- |
| Runtime    | Node.js (ES modules)                  |
| Framework  | Express 5                             |
| Database   | MongoDB (Mongoose ODM)                |
| Auth       | JWT (access + refresh tokens), bcrypt |
| Payments   | Stripe (Payment Intents, webhooks)    |
| Push       | Firebase Cloud Messaging (optional)   |
| Validation | Joi                                   |
| Email      | Nodemailer (OTP, password reset)      |

---

## Features

- **Auth:** Register, login, email verification (OTP), forgot/reset password, refresh tokens, logout (single + all devices).
- **Products:** CRUD, active/inactive, ownership (admin + service_provider), discounts, low-stock fields.
- **Cart:** Add/update/remove items, checkout to order, totals with discounts.
- **Orders:** Create from cart, cancel, update status (pending → paid → shipped → delivered), provider orders view.
- **Payments:** Stripe Payment Intent creation, webhook for success/failure, refunds (admin).
- **Users:** Profile, update, FCM token registration; admin user list/delete.
- **Favorites:** Add/remove, list, check by product.
- **Reviews:** Create (for delivered orders only), list by product/user, update/delete own.
- **Notifications:** In-app list for user; admin send (all or specific users), stats; optional FCM push.
- **Admin:** Dashboard stats (users, orders, products, notifications).
- **Background jobs:** Auto-cancel unpaid orders, cleanup abandoned carts (no Redis).

---

## Project Structure

```
practice_commerce/
├── config/           # App configuration
│   ├── firebase.js   # Firebase Admin (FCM)
│   └── stripe.js     # Stripe client + webhook secret
├── controllers/      # HTTP handlers (call services, send response)
├── jobs/
│   └── background.jobs.js   # Scheduled: cancel unpaid orders, abandon carts
├── middleware/       # auth, roles, errorHandler
├── models/           # Mongoose schemas + Joi validators
├── routes/           # Express routers per domain
├── services/         # Business logic
│   └── external_services/  # OTP, email, FCM token cleanup
├── utils/            # Response helpers, cart/price utils, ServiceError
├── index.js          # App entry, DB connect, routes, webhook, background jobs
└── docs/
    ├── API.md        # API reference
    └── PROJECT.md    # This file
```

---

## Architecture

- **Request flow:** Route → Middleware (auth/roles) → Controller → Service → Model/DB.
- **Errors:** Services throw `ServiceError(message, statusCode)`; central `errorHandler` middleware returns JSON `{ message }`.
- **Validation:** Joi validators in models; services validate input and throw 400 on failure.
- **Responses:** Dedicated utils per domain (e.g. `order.response.js`, `cart.response.js`) for consistent API shapes.

---

## Environment Variables

Create a `.env` file in the project root:

| Variable                                                               | Required | Description                                                                 |
| ---------------------------------------------------------------------- | -------- | --------------------------------------------------------------------------- |
| `PORT`                                                                 | Yes      | Server port (e.g. 5000).                                                    |
| `MONGO_URI`                                                            | Yes      | MongoDB connection string.                                                  |
| `JWT_SECRET_KEY`                                                       | Yes      | Secret for access tokens.                                                   |
| `JWT_REFRESH_SECRET_KEY`                                               | No       | Secret for refresh tokens (defaults to JWT_SECRET_KEY).                     |
| `STRIPE_SECRET_KEY`                                                    | Yes      | Stripe API secret key.                                                      |
| `STRIPE_WEBHOOK_SECRET`                                                | No       | Stripe webhook signing secret (needed for `/api/payments/webhook`).         |
| `ORDER_AUTO_CANCEL_MINUTES`                                            | No       | Minutes after which pending orders are auto-cancelled (default 30).         |
| `CART_ABANDON_MINUTES`                                                 | No       | Minutes after which active carts are marked abandoned (default 1440).       |
| `FIREBASE_SERVICE_ACCOUNT_PATH`                                        | No       | Absolute path to Firebase service account JSON (for FCM).                   |
| `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | No       | Alternative to file path for Firebase.                                      |
| Email (OTP)                                                            | Depends  | Nodemailer config (e.g. SMTP) if using email verification / password reset. |

---

## Getting Started

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment**

   - Copy `.env.example` to `.env` (or create `.env`) and set the variables above.

3. **Run the server**

   ```bash
   node index.js
   ```

   Or add to `package.json`: `"start": "node index.js"` and run `npm start`.

4. **Optional**
   - Stripe: Configure webhook in Stripe Dashboard to `https://your-domain/api/payments/webhook`.
   - Firebase: Add service account or env vars to enable push notifications.

---

## Key Conventions

- **Roles:** `user`, `admin`, `service_provider`. Service providers can create/manage their own products and see orders containing their products.
- **Order status:** `pending` → `paid` → `shipped` → `delivered` (or `cancelled`).
- **Payment:** Amounts stored in cents (Stripe). Order total is in major units; conversion to cents is done in the payment service.
- **Indexes:** Models define indexes for frequent queries (e.g. `userId`, `orderId`, `stripePaymentIntentId`, `(userId, status)` for cart).

---

## API Base URL

All API routes are under `/api`. See **docs/API.md** for the full endpoint reference.

---

## License

ISC (as in package.json).
