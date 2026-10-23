module.exports = {
  secretKey: process.env.PAYSTACK_SECRET_KEY,
  publicKey: process.env.PAYSTACK_PUBLIC_KEY,
  callbackUrl: process.env.PAYSTACK_CALLBACK_URL || 'http://localhost:5000/api/payments/callback',
  baseUrl: 'https://api.paystack.co',
};