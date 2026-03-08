# API Documentation

Base URL: `http://localhost:<PORT>/api` (replace `<PORT>` with your `process.env.PORT`, e.g. 5000).

---

## Authentication

Protected routes expect one of:

- **Header:** `Authorization: Bearer <accessToken>`
- **Header:** `x-auth-token: <accessToken>`

Responses use `401` when no/invalid token, and `403` when the user is banned or lacks permission.

---

## Common Response Shapes

- **Success:** `2xx` with JSON body (often includes a `message` field).
- **Error:** `4xx` / `5xx` with `{ "message": "Error description" }`.

---

## Auth — `/api/auth`

| Method | Path               | Auth | Description                                          |
| ------ | ------------------ | ---- | ---------------------------------------------------- |
| POST   | `/register`        | No   | Register a new user (requires email verification).   |
| POST   | `/login`           | No   | Login; returns `accessToken` and `refreshToken`.     |
| POST   | `/verify-email`    | No   | Verify email with OTP code.                          |
| POST   | `/resend-otp`      | No   | Resend OTP for verification.                         |
| POST   | `/forgot-password` | No   | Request password-reset OTP.                          |
| POST   | `/reset-password`  | No   | Reset password with OTP.                             |
| POST   | `/refresh-token`   | No   | Get new access token using refresh token.            |
| POST   | `/logout`          | No\* | Revoke current refresh token (body: `refreshToken`). |
| POST   | `/logout-all`      | Yes  | Revoke all refresh tokens for the current user.      |

\* Logout accepts token in body; no Bearer required.

### Request bodies

- **POST /register**  
  `name`, `email`, `password`, `phone`, `address` (array of strings).

- **POST /login**  
  `email`, `password`.

- **POST /verify-email**  
  `email`, `code` (OTP).

- **POST /resend-otp**  
  `email`.

- **POST /forgot-password**  
  `email`.

- **POST /reset-password**  
  `email`, `code` (OTP), `password`.

- **POST /refresh-token**  
  `refreshToken`.

- **POST /logout**  
  `refreshToken`.

### Auth response (login, verify-email, reset-password)

```json
{
  "id": "userId",
  "name": "...",
  "email": "...",
  "role": "user",
  "address": [...],
  "phone": "...",
  "accessToken": "...",
  "refreshToken": "...",
  "message": "..."
}
```

---

## Products — `/api/products`

| Method | Path          | Auth                            | Description                                  |
| ------ | ------------- | ------------------------------- | -------------------------------------------- |
| GET    | `/`           | No                              | List all active products (sorted by newest). |
| GET    | `/me/list`    | Yes (admin or service_provider) | List products owned by current user.         |
| GET    | `/:productId` | No                              | Get one product by ID.                       |
| POST   | `/`           | Yes (admin or service_provider) | Create a product.                            |
| PUT    | `/:productId` | Yes (admin or owner)            | Update a product.                            |
| DELETE | `/:productId` | Yes (admin or owner)            | Delete (deactivate) a product.               |

Create/update body: `name`, `price`, `color`, `size` (array), `description`, `image` (string or array of URIs), `stock`, `brand`, `category`, optional `discount`, optional `lowStockThreshold`.

---

## Cart — `/api/cart`

All cart routes require authentication.

| Method | Path                | Description                                                                       |
| ------ | ------------------- | --------------------------------------------------------------------------------- |
| GET    | `/`                 | Get current user's cart with totals.                                              |
| POST   | `/items`            | Add item: body `productId`, `quantity`, optional `selectedSize`, `selectedColor`. |
| PUT    | `/items/:productId` | Update item: body `quantity`, optional `selectedSize`, `selectedColor`.           |
| DELETE | `/items/:productId` | Remove item.                                                                      |
| POST   | `/checkout`         | Convert cart to order.                                                            |

### Checkout body

`shippingAddress`, `paymentMethod` (`cash_on_delivery` \| `credit_card` \| `paypal`), optional `shippingPrice`, `tax`, `orderNotes`.

---

## Orders — `/api/order`

| Method | Path                  | Auth                            | Description                                                  |
| ------ | --------------------- | ------------------------------- | ------------------------------------------------------------ |
| GET    | `/`                   | Admin                           | List all orders.                                             |
| GET    | `/me`                 | Yes                             | List current user's orders.                                  |
| GET    | `/:orderId`           | Yes                             | Get order by ID (owner, admin, or related service_provider). |
| POST   | `/`                   | Yes                             | Create order (body same shape as checkout).                  |
| POST   | `/me/:orderId/cancel` | Yes                             | Cancel own order (pending or paid).                          |
| PUT    | `/:orderId`           | Yes (admin or service_provider) | Update order (status, trackingNumber, orderNotes).           |
| GET    | `/provider/orders`    | Yes (admin or service_provider) | Orders containing provider's products.                       |
| DELETE | `/:orderId`           | Admin                           | Delete an order.                                             |

---

## Payment — `/api/payment`

| Method | Path                 | Auth        | Description                               |
| ------ | -------------------- | ----------- | ----------------------------------------- |
| POST   | `/intents`           | Yes         | Create Stripe PaymentIntent for an order. |
| POST   | `/:paymentId/refund` | Yes (admin) | Refund payment.                           |

- **POST /intents** body: `orderId`, optional `currency` (3-letter, e.g. USD).  
  Response: `clientSecret`, `paymentId`, `message` (use `clientSecret` with Stripe.js on the client).

- **POST /:paymentId/refund** body: optional `amount` (cents), optional `reason` (`duplicate` \| `fraudulent` \| `requested_by_customer`).

**Webhook (Stripe):** `POST /api/payments/webhook` — raw body, Stripe signature verification. Not for client calls.

---

## User — `/api/user`

| Method | Path            | Auth  | Description                                   |
| ------ | --------------- | ----- | --------------------------------------------- |
| GET    | `/me`           | Yes   | Get current user profile.                     |
| PUT    | `/me`           | Yes   | Update profile (name, email, phone, address). |
| POST   | `/me/fcm-token` | Yes   | Register FCM token for push: body `fcmToken`. |
| GET    | `/`             | Admin | List all users.                               |
| GET    | `/:userId`      | Admin | Get user by ID.                               |
| DELETE | `/:userId`      | Admin | Delete a user.                                |

---

## Favorites — `/api/favorite`

| Method | Path                   | Auth  | Description                                                |
| ------ | ---------------------- | ----- | ---------------------------------------------------------- |
| GET    | `/me`                  | Yes   | List current user's favorite product IDs.                  |
| GET    | `/me/check/:productId` | Yes   | Check if product is favorited: `{ isFavorited: boolean }`. |
| POST   | `/`                    | Yes   | Add favorite: body `productId`.                            |
| DELETE | `/:productId`          | Yes   | Remove favorite.                                           |
| GET    | `/users/:userId`       | Admin | List favorites of a user.                                  |

---

## Reviews — `/api/review`

| Method | Path                   | Auth  | Description                                                               |
| ------ | ---------------------- | ----- | ------------------------------------------------------------------------- |
| GET    | `/products/:productId` | No    | List reviews for a product (paginated).                                   |
| GET    | `/me`                  | Yes   | List current user's reviews.                                              |
| POST   | `/`                    | Yes   | Create review: body `productId`, `orderId`, `rating`, optional `comment`. |
| PUT    | `/:reviewId`           | Yes   | Update own review (rating, comment).                                      |
| DELETE | `/:reviewId`           | Yes   | Delete own review.                                                        |
| GET    | `/users/:userId`       | Admin | List reviews by a user.                                                   |

Query params for list endpoints: `page`, `limit`, `sortBy`, `sortOrder` (asc/desc).

---

## Notifications — `/api/notification`

| Method | Path           | Auth  | Description                                        |
| ------ | -------------- | ----- | -------------------------------------------------- |
| GET    | `/me`          | Yes   | List notifications for current user (paginated).   |
| GET    | `/admin/stats` | Admin | Notification stats (total, pending, sent, failed). |
| GET    | `/admin`       | Admin | List all notifications (paginated).                |
| GET    | `/admin/:id`   | Admin | Get notification by ID.                            |
| POST   | `/admin/send`  | Admin | Send custom notification.                          |

**POST /admin/send** body: `title`, `body`, optional `type`, `data` (object), `targetAudience` (`all_users` \| `specific_users`), `targetUserIds` (required if specific_users).

---

## Admin — `/api/admin`

| Method | Path     | Auth  | Description                                |
| ------ | -------- | ----- | ------------------------------------------ |
| GET    | `/stats` | Admin | Dashboard stats (users, orders, products). |

---

## Pagination

List endpoints that support pagination typically accept:

- `page` (default 1)
- `limit` (default 20, often capped)

Response includes a `pagination` object: `page`, `limit`, `total`, `totalPages`.

---

## HTTP Status Codes

| Code | Meaning                                 |
| ---- | --------------------------------------- |
| 200  | OK                                      |
| 201  | Created                                 |
| 400  | Bad request (validation, business rule) |
| 401  | Unauthorized (missing or invalid token) |
| 403  | Forbidden (banned or insufficient role) |
| 404  | Not found                               |
| 500  | Internal server error                   |
