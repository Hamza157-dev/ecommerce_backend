import { MongoMemoryServer } from 'mongodb-memory-server';

export default async function globalSetup() {
    const mongod = await MongoMemoryServer.create();
    const uri = mongod.getUri();

    global.__MONGOD__ = mongod;
    process.env.MONGO_URI = uri;

    // Ensure test JWT secrets (dotenv won't override these when config/stripe.js runs dotenv.config())
    process.env.JWT_SECRET_KEY = 'test-jwt-secret-for-testing-only-very-long';
    process.env.JWT_REFRESH_SECRET_KEY = 'test-refresh-secret-for-testing-only-very-long';
    process.env.NODE_ENV = 'test';
    process.env.PORT = '3099';
    process.env.PRICE_IN_CENTS = 'false';

    // Ensure a stripe key exists so config/stripe.js does not throw
    if (!process.env.STRIPE_SECRET_KEY) {
        process.env.STRIPE_SECRET_KEY = 'sk_test_dummy_for_unit_tests';
    }
    if (!process.env.STRIPE_WEBHOOK_SECRET) {
        process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test_dummy';
    }

    // Disable real email sending in tests — the email service returns null transporter
    // when EMAIL_USER is empty, so OTP emails are skipped but OTPs are still saved to DB.
    process.env.EMAIL_USER = '';
    process.env.EMAIL_PASSWORD = '';
    process.env.EMAIL_HOST = '';
}
