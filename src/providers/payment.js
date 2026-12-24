'use strict';
// Payment provider adapter (Razorpay).
// - Keys nahi hain (default): ONLINE order demo-gateway par PAID mark hota hai,
//   real paisa nahi katega. COD hamesha PENDING rehta hai (delivery par PAID).
// - Keys hain: PAYMENT_PROVIDER=razorpay (ya keys dekh kar auto) +
//   RAZORPAY_KEY_ID + RAZORPAY_KEY_SECRET .env mein do. Tab ONLINE order par
//   Razorpay order banta hai, payment PENDING rehta hai, aur app checkout ke
//   baad POST /payments/razorpay/verify (signature check) ya webhook se PAID hota hai.
// - Webhook ke liye RAZORPAY_WEBHOOK_SECRET bhi chahiye (Razorpay dashboard se).
// Razorpay SDK ki zaroorat nahi — REST API + HMAC signature seedha yahan hai.
const crypto = require('crypto');
const { httpError } = require('./sms');

function paymentConfig() {
  const wanted = (process.env.PAYMENT_PROVIDER || '').toLowerCase();
  const keyId = process.env.RAZORPAY_KEY_ID || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || '';
  if (wanted === 'demo') return { mode: 'demo', provider: 'demo' };
  if (keyId && keySecret) return { mode: 'real', provider: 'razorpay', keyId, keySecret, webhookSecret };
  if (wanted === 'razorpay') return { mode: 'unconfigured', provider: 'razorpay' };
  return { mode: 'demo', provider: 'demo' };
}

async function createRazorpayOrder({ amountInr, receipt, notes }) {
  const cfg = paymentConfig();
  if (cfg.mode !== 'real') {
    throw httpError(503, 'Razorpay configured nahi hai. .env mein RAZORPAY_KEY_ID aur RAZORPAY_KEY_SECRET do.');
  }
  let r;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 10000);
    try {
      r = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        signal: ctrl.signal,
        headers: {
          Authorization: 'Basic ' + Buffer.from(`${cfg.keyId}:${cfg.keySecret}`).toString('base64'),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: Math.round(amountInr * 100), // paise
          currency: 'INR',
          receipt: String(receipt).slice(0, 40),
          notes: notes || {},
        }),
      });
    } finally {
      clearTimeout(timer);
    }
  } catch (e) {
    throw httpError(502, `Razorpay se connect nahi hua: ${e.message}`);
  }
  const data = await r.json().catch(() => ({}));
  if (!r.ok || !data.id) {
    throw httpError(502, `Razorpay order fail: ${(data.error && data.error.description) || r.status}`);
  }
  return data; // { id: 'order_...', amount, currency, status: 'created', ... }
}

function safeEqualHex(a, b) {
  const ba = Buffer.from(String(a || ''));
  const bb = Buffer.from(String(b || ''));
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

// App checkout ke baad: signature = HMAC_SHA256(razorpay_order_id|razorpay_payment_id, key_secret)
function verifyCheckoutSignature({ razorpayOrderId, razorpayPaymentId, signature }) {
  const cfg = paymentConfig();
  if (cfg.mode !== 'real') return false;
  const expected = crypto
    .createHmac('sha256', cfg.keySecret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');
  return safeEqualHex(expected, signature);
}

// Webhook: signature = HMAC_SHA256(raw request body, webhook_secret)
function verifyWebhookSignature(rawBody, signature) {
  const cfg = paymentConfig();
  if (cfg.mode !== 'real' || !cfg.webhookSecret) return false;
  const expected = crypto.createHmac('sha256', cfg.webhookSecret).update(rawBody).digest('hex');
  return safeEqualHex(expected, signature);
}

module.exports = { paymentConfig, createRazorpayOrder, verifyCheckoutSignature, verifyWebhookSignature };
