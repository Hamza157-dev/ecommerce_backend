# Practice Commerce — CV Project Description

**Use the version below on your CV (short) or in your portfolio (full).**

---

## Short (CV / resume — 2–3 lines)

**E-commerce REST API** (Node.js, Express, MongoDB) with **Stripe payments**, **JWT auth** (access + refresh, email OTP verification), **role-based access** (user, admin, service provider), and **Firebase push notifications**. Structured in a **service layer** with consistent validation (Joi), error handling, and response shapes; includes **webhook handling**, **scheduled background jobs**, and **API + project documentation** with a Postman collection.

---

## Medium (CV bullet or portfolio blurb)

- **E-commerce backend** built with Node.js, Express, and MongoDB, exposing REST APIs for products, cart, orders, payments, users, reviews, favorites, and notifications.
- **Security & auth:** JWT access and refresh tokens with DB-backed revocation, email verification and password reset via OTP (Nodemailer), role-based access control (user, admin, service provider), and middleware-enforced authorization.
- **Payments:** Stripe Payment Intents, webhook signature verification, and admin refunds with correct order and payment state updates.
- **Architecture:** Clear separation of concerns (routes → middleware → controllers → services → models), shared response utilities and validation, central error handling, and MongoDB indexes for main query paths.
- **Production-oriented:** Config-driven Stripe and Firebase setup, scheduled jobs (e.g. auto-cancel unpaid orders, abandoned cart cleanup), optional FCM push with invalid-token cleanup.
- **Documentation & testability:** API reference, project overview, and a Postman collection covering all endpoints for handoff and integration testing.

---

## Full (Portfolio / LinkedIn “About this project”)

**Practice Commerce** is an e-commerce REST API that demonstrates backend design and integration skills relevant to product teams and companies running online stores or B2B platforms.

**What it does**  
The API supports the full flow from browsing to payment: product catalog (with ownership and discounts), cart and checkout, order lifecycle (pending → paid → shipped → delivered), Stripe payments and refunds, user accounts with email verification and password reset, reviews and favorites, and push notifications (Firebase FCM). Admin and service-provider roles get dedicated endpoints (e.g. dashboard stats, order management, sending notifications).

**Why it’s strong from a company perspective**

- **Structured and maintainable:** Controllers stay thin; business logic lives in services. Validation (Joi) and response shapes are consistent, and a single error middleware returns uniform JSON. New features slot into the same pattern.
- **Security-conscious:** Auth uses short-lived access tokens and refresh tokens stored and revocable in the DB. Registration enforces server-set roles; sensitive routes are protected by role middleware. Stripe webhooks are verified so only legitimate events update payments and orders.
- **Real integrations:** Stripe (Payment Intents, webhooks, refunds) and Firebase (FCM, optional) are wired with env-based config and graceful fallbacks, showing ability to integrate and document third-party services.
- **Operational readiness:** Background jobs handle unpaid order cancellation and abandoned cart cleanup. MongoDB indexes are defined for the main access patterns. API and project docs plus a Postman collection make onboarding and QA straightforward.

**Tech stack:** Node.js, Express 5, MongoDB (Mongoose), JWT, bcrypt, Stripe, Firebase Admin (FCM), Joi, Nodemailer.

---

_Pick the length that fits your CV or portfolio; you can trim the medium/full versions into bullets if needed._
