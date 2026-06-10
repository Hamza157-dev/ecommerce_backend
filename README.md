# E-commerce Backend API

A RESTful e-commerce backend built with Node.js, Express, and MongoDB. Supports full shopping workflows: auth with email OTP, product catalog, cart & checkout, orders, reviews, favorites, and Stripe payments.

## Tech Stack

- **Runtime**: Node.js (ES Modules)
- **Framework**: Express 5
- **Database**: MongoDB + Mongoose
- **Auth**: JWT (access + refresh tokens)
- **Payments**: Stripe
- **Email**: Nodemailer (SMTP / Gmail)
- **Push Notifications**: Firebase Admin SDK

---

## Getting Started

### Prerequisites

- Node.js 18+
- MongoDB instance (local or Atlas)

### Installation

```bash
npm install
```

### Environment Variables

Create a `.env` file in the project root:

```env
PORT=3000
MONGO_URI=mongodb://localhost:27017/ecommerce

# JWT
JWT_SECRET_KEY=your_access_token_secret
JWT_REFRESH_SECRET_KEY=your_refresh_token_secret

# Email (Gmail example)
EMAIL_USER=your@gmail.com
EMAIL_PASSWORD=your_app_password
EMAIL_FROM=your@gmail.com
# For custom SMTP, also set:
EMAIL_HOST=smtp.yourhost.com
EMAIL_PORT=587

# Stripe
STRIPE_SECRET_KEY=sk_live_...
STRIPE_PUBLISHABLE_KEY=pk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...

# Firebase (optional — push notifications)
FIREBASE_SERVICE_ACCOUNT_PATH=./firebase-service-account.json

# Price handling (set true if you want to store prices in cents)
PRICE_IN_CENTS=false
```

### Run

```bash
npm start
```

---

## Auth Flow

Registration requires email verification before tokens are issued:

1. `POST /api/auth/register` — creates account, sends OTP to email
2. `POST /api/auth/verify-email` — submit OTP → receive `accessToken` + `refreshToken`
3. `POST /api/auth/login` — subsequent logins

All protected endpoints require:
```
Authorization: Bearer <accessToken>
```

---

## Roles

| Role | Permissions |
|---|---|
| `user` | Browse, cart, orders, reviews, favorites |
| `service_provider` | All of above + create/manage own products, view own orders |
| `admin` | Full access including user management, stats, refunds |

---

## API Overview

| Group | Base Path |
|---|---|
| Auth | `/api/auth` |
| Products | `/api/products` |
| Cart | `/api/cart` |
| Orders | `/api/order` |
| Reviews | `/api/review` |
| Favorites | `/api/favorite` |
| Payments | `/api/payment` |
| Users | `/api/user` |
| Admin | `/api/admin` |
| Notifications | `/api/notification` |

Full endpoint list and request/response examples are available in the included Postman collection.

---

## Postman Collection

Import `ecommerce-api.postman_collection.json` into Postman.

Set the `baseUrl` collection variable to your server URL. After running **Login** or **Verify Email**, the `accessToken`, `refreshToken`, and `userId` variables are set automatically for all subsequent requests.

---

## Payments (Stripe)

1. Call `POST /api/payment/intents` with an `orderId` → receive `clientSecret`
2. Use `clientSecret` on the frontend with Stripe.js to complete payment
3. Stripe calls `POST /api/payments/webhook` server-side — do not call this manually

> The webhook endpoint uses a raw body parser and must be registered before `express.json()` middleware.

---

## Running Tests

```bash
npm test
```

Uses Jest + Supertest + an in-memory MongoDB instance. No real database or email credentials required — email sending is disabled automatically in the test environment.

---

## Error Format

All errors return a consistent shape:

```json
{ "message": "Human readable error message" }
```

HTTP status codes used: `200`, `201`, `400`, `401`, `403`, `404`, `500`.
